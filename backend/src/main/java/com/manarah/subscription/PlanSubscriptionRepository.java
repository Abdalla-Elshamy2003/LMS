package com.manarah.subscription;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface PlanSubscriptionRepository extends JpaRepository<PlanSubscription, Long> {
    List<PlanSubscription> findByPlanIdAndStudentIdOrderByIdDesc(Long planId, Long studentId);
    List<PlanSubscription> findByPlanIdOrderByIdDesc(Long planId);
    List<PlanSubscription> findByTenantIdAndStatus(Long tenantId, String status);
    List<PlanSubscription> findByStatus(String status);
    List<PlanSubscription> findByStudentIdInOrderByIdDesc(Collection<Long> studentIds);
    List<PlanSubscription> findByPlanIdAndStatus(Long planId, String status);
    List<PlanSubscription> findByStudentIdAndStatus(Long studentId, String status);

    /** Running periods whose end has come (or comes) by {@code at}; the column is text, so Postgres compares it as a time. */
    @Query(value = "select * from plan_subscriptions where status = 'ACTIVE' and cast(ends_at as timestamptz) <= :at order by id", nativeQuery = true)
    List<PlanSubscription> endingBy(@Param("at") Instant at);

    /**
     * One student's dealings with one plan, one at a time until the transaction ends: requests, periods, and the
     * invoices and receipts that start them. Everything that changes those takes this first, then re-reads.
     */
    @Query(value = "select cast(pg_advisory_xact_lock(hashtextextended('plan-period:' || :planId || ':' || :studentId, 0)) as text)", nativeQuery = true)
    String lock(@Param("planId") Long planId, @Param("studentId") Long studentId);
}
