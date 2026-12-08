package com.smartagri.backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "sensor_readings",
    uniqueConstraints = @UniqueConstraint(name = "uq_sensor_message", columnNames = {"sensor_id", "message_id"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SensorReading {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "message_id", nullable = false)
    private UUID messageId;

    @Column(name = "sensor_id", nullable = false, length = 64)
    private String sensorId;

    @Column(name = "value", nullable = false)
    private Double value;

    @Column(name = "unit", nullable = false, length = 16)
    private String unit;

    @Column(name = "qos", nullable = false)
    private Short qos;

    @Column(name = "published_at", nullable = false)
    private Instant publishedAt;

    @Column(name = "received_at", nullable = false)
    private Instant receivedAt;
}