package com.smartagri.backend.service;

import org.springframework.stereotype.Service;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.LongAdder;

@Service
public class CoreMetricsService {

    private final LongAdder totalAcceptedMessages = new LongAdder();
    private final LongAdder duplicateMessages = new LongAdder();
    private final LongAdder malformedMessages = new LongAdder();
    private final LongAdder totalLatencyMs = new LongAdder();
    private final AtomicLong lastLatencyMs = new AtomicLong(0);

    public void recordAccepted(long latencyMs) {
        long safeLatency = Math.max(0L, latencyMs);
        totalAcceptedMessages.increment();
        totalLatencyMs.add(safeLatency);
        lastLatencyMs.set(safeLatency);
    }

    public void recordDuplicate() {
        duplicateMessages.increment();
    }

    public void recordMalformed() {
        malformedMessages.increment();
    }

    public long getTotalAcceptedMessages() {
        return totalAcceptedMessages.sum();
    }

    public long getDuplicateMessages() {
        return duplicateMessages.sum();
    }

    public long getMalformedMessages() {
        return malformedMessages.sum();
    }

    public double getAverageLatencyMs() {
        long count = totalAcceptedMessages.sum();
        return count == 0 ? 0.0 : (double) totalLatencyMs.sum() / count;
    }

    public long getLastLatencyMs() {
        return lastLatencyMs.get();
    }
}