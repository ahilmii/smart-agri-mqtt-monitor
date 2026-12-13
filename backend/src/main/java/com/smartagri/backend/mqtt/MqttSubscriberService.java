package com.smartagri.backend.mqtt;

import com.smartagri.backend.service.TelemetryProcessingService;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.eclipse.paho.client.mqttv3.*;
import org.eclipse.paho.client.mqttv3.persist.MemoryPersistence;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Slf4j
@Service
@RequiredArgsConstructor
public class MqttSubscriberService implements MqttCallbackExtended {

    private final TelemetryProcessingService processingService;
    private final ExecutorService subscribeExecutor = Executors.newSingleThreadExecutor(r -> {
        Thread thread = new Thread(r, "mqtt-subscribe-worker");
        thread.setDaemon(true);
        return thread;
    });

    @Value("${mqtt.broker-url}")
    private String brokerUrl;

    @Value("${mqtt.client-id}")
    private String clientId;

    @Value("${mqtt.topic-filter}")
    private String topicFilter;

    @Value("${mqtt.qos:1}")
    private int qos;

    private MqttClient mqttClient;

    @PostConstruct
    public void start() {
        try {
            mqttClient = new MqttClient(brokerUrl, clientId, new MemoryPersistence());
            mqttClient.setCallback(this);

            MqttConnectOptions options = new MqttConnectOptions();
            options.setAutomaticReconnect(true);
            options.setCleanSession(false);
            options.setConnectionTimeout(10);
            options.setKeepAliveInterval(30);

            log.info("MQTT Broker'a bağlanılıyor: {}", brokerUrl);
            mqttClient.connect(options);
        } catch (MqttException e) {
            log.error("İlk MQTT bağlantısı başarısız, arka planda tekrar denenecek: {}", e.getMessage());
        }
    }

    @Override
    public void connectComplete(boolean reconnect, String serverURI) {
        subscribeExecutor.submit(() -> {
            try {
                if (mqttClient != null && mqttClient.isConnected()) {
                    mqttClient.subscribe(topicFilter, qos);
                    log.info("MQTT {} başarılı ({}). Abone olunan topic: {}",
                            reconnect ? "yeniden bağlantı" : "bağlantı", serverURI, topicFilter);
                }
            } catch (MqttException e) {
                log.error("Topic abonelik hatası ({}): {}", topicFilter, e.getMessage());
            }
        });
    }

    @Override
    public void connectionLost(Throwable cause) {
        log.warn("MQTT Broker bağlantısı koptu! Otomatik yeniden bağlanma devrede. Sebep: {}",
                cause != null ? cause.getMessage() : "Bilinmiyor");
    }

    @Override
    public void messageArrived(String topic, MqttMessage message) {
        try {
            String payload = new String(message.getPayload(), StandardCharsets.UTF_8);
            if (topic.endsWith("/telemetry")) {
                processingService.processTelemetry(topic, payload, message.getQos());
            } else if (topic.endsWith("/status")) {
                processingService.processStatusMessage(topic, payload);
            } else {
                log.debug("Bilinmeyen alt topic yoksayıldı: {}", topic);
            }
        } catch (Throwable t) {
            log.error("Mesaj işlenirken beklenmeyen hata (topic={}): {}", topic, t.getMessage(), t);
        }
    }

    @Override
    public void deliveryComplete(IMqttDeliveryToken token) {
        // Yalnızca subscriber rolünde kullanılıyor
    }

    @PreDestroy
    public void stop() {
        subscribeExecutor.shutdownNow();
        try {
            if (mqttClient != null) {
                if (mqttClient.isConnected()) {
                    mqttClient.disconnect();
                }
                mqttClient.close();
            }
        } catch (MqttException e) {
            log.warn("MQTT kapatılırken uyarı: {}", e.getMessage());
        }
    }
}