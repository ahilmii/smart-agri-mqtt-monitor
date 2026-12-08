package com.smartagri.backend.repository;

import com.smartagri.backend.entity.SensorReading;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SensorReadingRepository extends JpaRepository<SensorReading, Long> {
    boolean existsBySensorIdAndMessageId(String sensorId, UUID messageId);
    List<SensorReading> findBySensorIdOrderByPublishedAtDesc(String sensorId, Pageable pageable);
    Optional<SensorReading> findTopBySensorIdOrderByPublishedAtDesc(String sensorId);
}