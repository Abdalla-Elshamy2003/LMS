package com.manarah.payment.repo;

import com.manarah.payment.domain.CoursePurchaseOrder;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface CoursePurchaseOrderRepository extends JpaRepository<CoursePurchaseOrder, Long> {
    Optional<CoursePurchaseOrder> findByTenantIdAndReference(Long tenantId, String reference);
    Optional<CoursePurchaseOrder> findFirstByTenantIdAndUserIdAndCourseIdAndStatusOrderByCreatedAtDesc(Long tenantId, Long userId, Long courseId, String status);
    /** Tenant-less lookup for the Paymob webhook, which arrives with no JWT/tenant context —
     *  the order's own tenantId is then seeded into {@link com.manarah.common.tenant.TenantContext}. */
    Optional<CoursePurchaseOrder> findByReference(String reference);
    Optional<CoursePurchaseOrder> findByGatewayOrderId(String gatewayOrderId);
    boolean existsByStudentIdAndCourseIdAndStatus(Long studentId, Long courseId, String status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from CoursePurchaseOrder o where o.id = :id")
    Optional<CoursePurchaseOrder> lockById(@Param("id") Long id);
}
