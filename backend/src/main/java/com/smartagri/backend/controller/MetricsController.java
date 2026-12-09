package com.smartagri.backend.controller;

import com.smartagri.backend.repository.NetworkEventRepository;
import com.smartagri.backend.service.CoreMetricsService;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

@RestController
public class MetricsController {

    private final CoreMetricsService metricsService;
    private final NetworkEventRepository eventRepository;

    public MetricsController(CoreMetricsService metricsService, NetworkEventRepository eventRepository) {
        this.metricsService = metricsService;
        this.eventRepository = eventRepository;
    }

    @GetMapping("/api/metrics")
    public MetricsResponse metrics() {
        var recentEvents = eventRepository.findAll(
                        PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "occurredAt", "id")))
                .stream()
                .map(event -> new NetworkEventResponse(
                        event.getId(), event.getSensorId(), event.getEventType(), event.getOccurredAt()))
                .toList();

        return new MetricsResponse(
                metricsService.getTotalAcceptedMessages(),
                metricsService.getDuplicateMessages(),
                metricsService.getMalformedMessages(),
                metricsService.getAverageLatencyMs(),
                metricsService.getLastLatencyMs(),
                recentEvents
        );
    }

    public record MetricsResponse(
            long totalAcceptedMessages,
            long duplicateMessages,
            long malformedMessages,
            double averageLatencyMs,
            long lastLatencyMs,
            List<NetworkEventResponse> recentEvents
    ) {}

    public record NetworkEventResponse(Long id, String sensorId, String eventType, Instant occurredAt) {}
}
