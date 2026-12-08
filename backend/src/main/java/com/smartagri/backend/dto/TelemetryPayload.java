package com.smartagri.backend.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.Instant;
import java.util.UUID;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class TelemetryPayload {

    @NotNull(message = "message_id zorunludur")
    @JsonProperty("message_id")
    private UUID messageId;

    @NotBlank(message = "sensor_id zorunludur")
    @JsonProperty("sensor_id")
    private String sensorId;

    @JsonProperty("sensor_type")
    private String sensorType;

    private String location;

    @NotNull(message = "value zorunludur")
    private Double value;

    private String unit;

    @NotNull(message = "timestamp zorunludur")
    private Instant timestamp;
}