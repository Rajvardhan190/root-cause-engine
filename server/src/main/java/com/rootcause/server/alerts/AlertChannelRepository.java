package com.rootcause.server.alerts;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AlertChannelRepository extends JpaRepository<AlertChannelEntity, Long> {

    List<AlertChannelEntity> findByEnabledTrue();

    List<AlertChannelEntity> findAllByOrderByCreatedAtDesc();
}
