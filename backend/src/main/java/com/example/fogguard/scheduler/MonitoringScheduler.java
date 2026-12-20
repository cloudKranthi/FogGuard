package com.example.fogguard.scheduler;

import com.example.fogguard.service.MonitoringService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class MonitoringScheduler {

    private final MonitoringService monitoringService;


    @Scheduled(
        fixedDelayString = "${app.monitoring.interval-ms:1800000}",
        initialDelayString = "${app.monitoring.initial-delay-ms:60000}"
    )
    public void runMonitoring() {

        log.info("Starting FogGuard journey monitoring");

        try {

            monitoringService.monitorJourneys();

        } catch (Exception exception) {

            log.error("Journey monitoring cycle failed", exception);
        }

        log.info("FogGuard monitoring cycle completed");
    }
}