package com.smartagri.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartagri.backend.dto.TelemetryPayload;
import com.smartagri.backend.entity.NetworkEvent;
import com.smartagri.backend.entity.Sensor;
import com.smartagri.backend.entity.SensorReading;
import com.smartagri.backend.event.SensorStatusChangedEvent;
import com.smartagri.backend.event.TelemetryReceivedEvent;
import com.smartagri.backend.repository.NetworkEventRepository;
import com.smartagri.backend.repository.SensorReadingRepository;
import com.smartagri.backend.repository.SensorRepository;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class TelemetryProcessingService {

    private final ObjectMapper objectMapper;
    private final Validator validator;
    private final SensorRepository sensorRepository;
    private final SensorReadingRepository readingRepository;
    private final NetworkEventRepository eventRepository;
    private final CoreMetricsService metricsService;
    private final ApplicationEventPublisher eventPublisher;

    // Son 10.000 (sensorId:messageId) kaydını tutan thread-safe bellek içi LRU önbelleği
    private final Set<String> recentMessageCache = Collections.synchronizedSet(
        Collections.newSetFromMap(new LinkedHashMap<>(1024, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Boolean> eldest) {
                return size() > 10_000;
            }
        })
    );

    public void processTelemetry(String topic, String rawJson, int qos) {
        Instant receivedAt = Instant.now();
        TelemetryPayload payload;

        // 1. JSON Parse & Alan Doğrulaması (Hatalı mesajlarda uygulama çökmez)
        try {
            payload = objectMapper.readValue(rawJson, TelemetryPayload.class);
            Set<ConstraintViolation<TelemetryPayload>> violations = validator.validate(payload);
            if (!violations.isEmpty()) {
                logMalformed(null, "Eksik/geçersiz alanlar: " + violations + " | Raw: " + rawJson);
                return;
            }
        } catch (Exception ex) {
            logMalformed(null, "JSON parse hatası: " + ex.getMessage() + " | Raw: " + rawJson);
            return;
        }

        String sensorId = payload.getSensorId();
        String dedupKey = sensorId + ":" + payload.getMessageId();

        // 2. Birinci Katman Duplicate Kontrolü (Bellek içi + DB sorgusu)
        if (recentMessageCache.contains(dedupKey)
                || readingRepository.existsBySensorIdAndMessageId(sensorId, payload.getMessageId())) {
            handleDuplicate(sensorId, payload.getMessageId().toString());
            return;
        }

        // 3. Sensörü getir (Yük testlerinde dinamik gelen yeni sensörleri otomatik oluştur)
        String[] topicParts = topic.split("/");
        String topicLocation = topicParts.length >= 2 ? topicParts[1] : "greenhouse-1";
        String location = payload.getLocation() != null ? payload.getLocation() : topicLocation;
        String sensorType = payload.getSensorType() != null ? payload.getSensorType() : inferSensorType(sensorId);
        String unit = payload.getUnit() != null ? payload.getUnit() : inferUnit(sensorType);

        Sensor sensor = sensorRepository.findById(sensorId).orElseGet(() ->
            sensorRepository.save(Sensor.builder()
                .sensorId(sensorId)
                .sensorType(sensorType)
                .location(location)
                .unit(unit)
                .status("OFFLINE")
                .build())
        );

        // 4. Ölçümü kaydet + İkinci Katman Duplicate Kontrolü (DB UNIQUE kısıtı)
        SensorReading reading = SensorReading.builder()
            .messageId(payload.getMessageId())
            .sensorId(sensorId)
            .value(payload.getValue())
            .unit(unit)
            .qos((short) qos)
            .publishedAt(payload.getTimestamp())
            .receivedAt(receivedAt)
            .build();

        try {
            reading = readingRepository.saveAndFlush(reading);
            recentMessageCache.add(dedupKey);
        } catch (DataIntegrityViolationException ex) {
            handleDuplicate(sensorId, payload.getMessageId().toString());
            return;
        }

        // 5. Gecikme hesabı ve sensör durumunun ONLINE güncellenmesi
        long latencyMs = Duration.between(payload.getTimestamp(), receivedAt).toMillis();
        metricsService.recordAccepted(latencyMs);

        String previousStatus = sensor.getStatus();
        sensor.setLastSeenAt(receivedAt);
        sensor.setStatus("ONLINE");
        sensorRepository.save(sensor);

        if (!"ONLINE".equalsIgnoreCase(previousStatus)) {
            eventRepository.save(NetworkEvent.builder()
                .sensorId(sensorId)
                .eventType("SENSOR_ONLINE")
                .details("Telemetri verisi ile çevrimiçi oldu")
                .build());
            eventPublisher.publishEvent(new SensorStatusChangedEvent(sensor, previousStatus, "ONLINE", "TELEMETRY"));
        }

        log.info("[TELEMETRY] sensor={} value={}{} qos={} latency={}ms",
            sensorId, payload.getValue(), unit, qos, Math.max(0L, latencyMs));

        eventPublisher.publishEvent(new TelemetryReceivedEvent(sensor, reading, Math.max(0L, latencyMs)));
    }

    public void processStatusMessage(String topic, String rawStatus) {
        // Beklenen topic: agri/{location}/{sensor_id}/status
        String[] parts = topic.split("/");
        if (parts.length < 4) {
            logMalformed(null, "Geçersiz status topic yapısı: " + topic);
            return;
        }

        String location = parts[1];
        String sensorId = parts[2];
        String normalizedStatus = rawStatus == null ? "" : rawStatus.trim().toUpperCase();

        if (!"ONLINE".equals(normalizedStatus) && !"OFFLINE".equals(normalizedStatus)) {
            logMalformed(sensorId, "Geçersiz LWT durum değeri: " + rawStatus);
            return;
        }

        Sensor sensor = sensorRepository.findById(sensorId).orElseGet(() ->
            sensorRepository.save(Sensor.builder()
                .sensorId(sensorId)
                .sensorType(inferSensorType(sensorId))
                .location(location)
                .unit(inferUnit(inferSensorType(sensorId)))
                .status("OFFLINE")
                .build())
        );

        String previousStatus = sensor.getStatus();
        if ("ONLINE".equals(normalizedStatus)) {
            sensor.setLastSeenAt(Instant.now());
        }
        sensor.setStatus(normalizedStatus);
        sensorRepository.save(sensor);

        if (!normalizedStatus.equalsIgnoreCase(previousStatus)) {
            String eventType = "ONLINE".equals(normalizedStatus) ? "SENSOR_ONLINE" : "SENSOR_OFFLINE";
            eventRepository.save(NetworkEvent.builder()
                .sensorId(sensorId)
                .eventType(eventType)
                .details("MQTT LWT/Status mesajı: " + normalizedStatus)
                .build());
            log.info("[LWT STATUS] sensor={} {} -> {}", sensorId, previousStatus, normalizedStatus);
            eventPublisher.publishEvent(new SensorStatusChangedEvent(sensor, previousStatus, normalizedStatus, "LWT"));
        }
    }

    private void handleDuplicate(String sensorId, String messageId) {
        metricsService.recordDuplicate();
        eventRepository.save(NetworkEvent.builder()
            .sensorId(sensorId)
            .eventType("DUPLICATE_DROPPED")
            .details("Tekrarlı message_id engellendi: " + messageId)
            .build());
        log.warn("[DUPLICATE] sensor={} message_id={} (Toplam duplicate: {})",
            sensorId, messageId, metricsService.getDuplicateMessages());
    }

    private void logMalformed(String sensorId, String details) {
        metricsService.recordMalformed();
        eventRepository.save(NetworkEvent.builder()
            .sensorId(sensorId)
            .eventType("MALFORMED_PAYLOAD")
            .details(details)
            .build());
        log.warn("[MALFORMED] {}", details);
    }

    private String inferSensorType(String sensorId) {
        if (sensorId.startsWith("temp")) return "temperature";
        if (sensorId.startsWith("soil")) return "soil_moisture";
        if (sensorId.startsWith("hum")) return "humidity";
        if (sensorId.startsWith("light")) return "light";
        return "generic";
    }

    private String inferUnit(String sensorType) {
        return switch (sensorType) {
            case "temperature" -> "C";
            case "soil_moisture", "humidity" -> "%";
            case "light" -> "lux";
            default -> "unit";
        };
    }
}