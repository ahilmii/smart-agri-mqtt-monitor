package com.smartagri.backend.repository;

import com.smartagri.backend.entity.Sensor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;

public interface SensorRepository extends JpaRepository<Sensor, String> {
    List<Sensor> findByStatusAndLastSeenAtBefore(String status, Instant threshold);
    long countByStatus(String status);
}