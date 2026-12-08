package com.smartagri.backend.event;

import com.smartagri.backend.entity.Sensor;

public record SensorStatusChangedEvent(
    Sensor sensor,
    String previousStatus,
    String newStatus,
    String reason
) {}