package com.rootcause.server.payments;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<PaymentEntity, UUID> {

    Optional<PaymentEntity> findByRazorpayOrderId(String razorpayOrderId);

    /** The user's most recent successful payment, if any. */
    Optional<PaymentEntity> findFirstByUserIdAndStatusOrderByPaidAtDesc(UUID userId, String status);

    /** All of the user's successful payments, oldest first (to add up early renewals). */
    java.util.List<PaymentEntity> findByUserIdAndStatusOrderByPaidAtAsc(UUID userId, String status);

    /** How many orders the user started since a moment (paid or not). */
    long countByUserIdAndCreatedAtAfter(UUID userId, java.time.Instant since);
}
