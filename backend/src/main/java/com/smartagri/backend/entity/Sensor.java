package com.smartagri.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "sensors")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Sensor {

    @Id
    @Column(name = "sensor_id", length = 64)
    private String sensorId;

    @Column(name = "sensor_type", nullable = false, length = 32)
    private String sensorType;

    @Column(name = "location", nullable = false, length = 64)
    private String location;

    @Column(name = "unit", nullable = false, length = 16)
    private String unit;

    @Column(name = "status", nullable = false, length = 16)
    private String status;

    @Column(name = "last_seen_at")
    private Instant lastSeenAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.status == null) {
            this.status = "OFFLINE";
        }
    }
}