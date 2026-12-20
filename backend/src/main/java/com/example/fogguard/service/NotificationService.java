package com.example.fogguard.service;

import com.example.fogguard.entity.Alert;
import com.example.fogguard.entity.Journey;
import com.example.fogguard.enums.DataMode;
import com.example.fogguard.enums.JourneyStatus;
import com.example.fogguard.repository.AlertRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sns.model.PublishRequest;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final SnsClient snsClient;

    private final AlertRepository alertRepository;

    @Value("${app.aws.sns.topic-arn:}")
    private String topicArn;

    @Value("${app.aws.sns.recipient-email:}")
    private String recipientEmail;


    @Transactional
    public void sendAlert(UUID alertId) {

        Alert alert = alertRepository

                .findById(alertId)

                .orElse(null);

        if (alert == null || alert.isEmailSent()) {

            return;
        }

        Journey journey = alert.getJourney();

        if (!journey.isEmailAlertsEnabled()

                || !journey.isMonitoringEnabled()

                || journey.getStatus() != JourneyStatus.PLANNED

                || alert.getDataMode() != DataMode.LIVE) {

            return;
        }

        if (recipientEmail == null

                || recipientEmail.isBlank()

                || !recipientEmail.equalsIgnoreCase(

                        journey.getUser().getEmail()
                )) {

            return;
        }

        if (topicArn == null || topicArn.isBlank()) {

            alert.setEmailFailureReason(
                    "SNS topic is not configured"
            );

            return;
        }

        try {

            PublishRequest request =
                    PublishRequest.builder()

                            .topicArn(topicArn)

                            .subject(
                                    "FogGuard - Visibility Risk Alert"
                            )

                            .message(buildMessage(alert))

                            .build();

            snsClient.publish(request);

            alert.setEmailSent(true);

            alert.setEmailSentAt(Instant.now());

            alert.setEmailFailureReason(null);

            log.info(

                    "SNS notification accepted for alert {}",

                    alertId
            );

        } catch (Exception exception) {

            alert.setEmailFailureReason(

                    exception.getClass().getSimpleName()
            );

            log.error(

                    "SNS notification failed for alert {}",

                    alertId,

                    exception
            );
        }

        alertRepository.save(alert);
    }


    private String buildMessage(Alert alert) {

        Journey journey = alert.getJourney();

        return """

                FogGuard - Visibility Risk Alert

                Journey: %s to %s

                Route segment: %s

                Previous risk: %s

                Current risk: %s

                Estimated segment arrival (UTC): %s

                Reason: %s

                Forecast source: %s

                Please review current road and weather conditions
                before continuing your journey.

                This is a forecast-based advisory, not a guarantee
                of road safety.

                """.formatted(

                journey.getSource(),

                journey.getDestination(),

                alert.getSegment().getSegmentKey(),

                alert.getPreviousBand(),

                alert.getNewBand(),

                alert.getSegment().getEta(),

                alert.getReason(),

                alert.getSource()
        );
    }
}