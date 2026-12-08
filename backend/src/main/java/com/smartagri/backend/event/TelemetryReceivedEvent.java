package com.smartagri.backend.event;

import com.smartagri.backend.entity.Sensor;
import com.smartagri.backend.entity.SensorReading;

public record TelemetryReceivedEvent(
    Sensor sensor,
    SensorReading reading,
    long latencyMs
) {}