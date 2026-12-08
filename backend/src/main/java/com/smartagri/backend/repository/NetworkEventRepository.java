package com.smartagri.backend.repository;

import com.smartagri.backend.entity.NetworkEvent;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NetworkEventRepository extends JpaRepository<NetworkEvent, Long> {
    long countByEventType(String eventType);
}