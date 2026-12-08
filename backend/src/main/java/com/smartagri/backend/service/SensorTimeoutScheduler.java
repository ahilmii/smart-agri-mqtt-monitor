package com.smartagri.backend.service;

import com.smartagri.backend.entity.NetworkEvent;
import com.smartagri.backend.entity.Sensor;
import com.smartagri.backend.event.SensorStatusChangedEvent;
import com.smartagri.backend.repository.NetworkEventRepository;
import com.smartagri.backend.repository.SensorRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class SensorTimeoutScheduler {

    private final SensorRepository sensorRepository;
    private final NetworkEventRepository eventRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Value("${mqtt.sensor-timeout-seconds:15}")
    private long timeoutSeconds;

    @Scheduled(fixedRate = 3000)
    @Transactional
    public void checkSensorTimeouts() {
        Instant threshold = Instant.now().minusSeconds(timeoutSeconds);
        List<Sensor> staleSensors = sensorRepository.findByStatusAndLastSeenAtBefore("ONLINE", threshold);

        for (Sensor sensor : staleSensors) {
            sensor.setStatus("OFFLINE");
            sensorRepository.save(sensor);

            eventRepository.save(NetworkEvent.builder()
                .sensorId(sensor.getSensorId())
                .eventType("SENSOR_OFFLINE")
                .details(timeoutSeconds + " saniye boyunca veri gelmedi (Heartbeat Timeout)")
                .build());

            log.warn("[TIMEOUT] sensor={} {} saniyedir pasif -> OFFLINE işaretlendi.",
                sensor.getSensorId(), timeoutSeconds);

            eventPublisher.publishEvent(new SensorStatusChangedEvent(sensor, "ONLINE", "OFFLINE", "TIMEOUT"));
        }
    }
}