package com.smartagri.backend.controller;

import com.smartagri.backend.repository.SensorReadingRepository;
import com.smartagri.backend.repository.SensorRepository;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.smartagri.backend.service.SensorStreamService;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/sensors")
public class SensorController {

    private final SensorRepository sensorRepository;
    private final SensorReadingRepository readingRepository;
    private final SensorStreamService sensorStreamService;

    public SensorController(
            SensorRepository sensorRepository,
            SensorReadingRepository readingRepository,
            SensorStreamService sensorStreamService
    ) {
        this.sensorRepository = sensorRepository;
        this.readingRepository = readingRepository;
        this.sensorStreamService = sensorStreamService;
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        return sensorStreamService.subscribe();
    }

    @GetMapping("/latest")
    public List<LatestSensorResponse> latest() {
        return sensorRepository.findAll(Sort.by("sensorId")).stream()
                .map(sensor -> {
                    var reading = readingRepository
                            .findTopBySensorIdOrderByPublishedAtDesc(sensor.getSensorId())
                            .orElse(null);

                    return new LatestSensorResponse(
                            sensor.getSensorId(),
                            sensor.getSensorType(),
                            sensor.getLocation(),
                            sensor.getStatus(),
                            reading == null ? sensor.getUnit() : reading.getUnit(),
                            reading == null ? null : reading.getValue(),
                            sensor.getLastSeenAt(),
                            reading == null ? null : reading.getPublishedAt()
                    );
                })
                .toList();
    }

    public record LatestSensorResponse(
            String sensorId,
            String sensorType,
            String location,
            String status,
            String unit,
            Double lastValue,
            Instant lastSeenAt,
            Instant publishedAt
    ) {}
}