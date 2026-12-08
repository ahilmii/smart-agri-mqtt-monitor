package com.smartagri.backend.service;

import com.smartagri.backend.event.TelemetryReceivedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class SensorStreamService {

    private final Set<SseEmitter> clients = ConcurrentHashMap.newKeySet();

    public SseEmitter subscribe() {
        SseEmitter client = new SseEmitter(0L);
        client.onCompletion(() -> clients.remove(client));
        client.onTimeout(() -> {
            clients.remove(client);
            client.complete();
        });
        client.onError(error -> clients.remove(client));

        clients.add(client);
        send(client, "connected");
        return client;
    }

    @EventListener(TelemetryReceivedEvent.class)
    public void onTelemetryReceived() {
        for (SseEmitter client : clients) {
            send(client, "sensor-update");
        }
    }

    private void send(SseEmitter client, String eventName) {
        try {
            client.send(SseEmitter.event().name(eventName).data("ok"));
        } catch (IOException | IllegalStateException exception) {
            clients.remove(client);
        }
    }
}