package com.manarah.communication.repo;

import com.manarah.communication.domain.SupportCase;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface SupportCaseRepository extends JpaRepository<SupportCase, Long> {
    /**
     * The cases a person may open (the list form of SupportService.canView): their own; the whole space's for its
     * administration ({@code managedTenants} holds their space), with the unassigned ones of the spaces it runs
     * ({@code overseenTenants}); and a teacher's assigned ones.
     */
    String VISIBLE = """
            (c.createdByUserId = :userId
             OR c.tenantId IN :managedTenants
             OR (c.assignedTeacherId IS NULL AND c.tenantId IN :overseenTenants)
             OR (c.tenantId = :tenantId AND c.assignedTeacherId = :teacherId))""";

    @Query("SELECT c FROM SupportCase c WHERE " + VISIBLE + " AND c.status IN :statuses ORDER BY c.lastMessageAt DESC, c.id DESC")
    Page<SupportCase> visible(@Param("userId") Long userId, @Param("tenantId") Long tenantId, @Param("teacherId") Long teacherId,
                              @Param("managedTenants") Collection<Long> managedTenants,
                              @Param("overseenTenants") Collection<Long> overseenTenants,
                              @Param("statuses") Collection<String> statuses, Pageable pageable);

    interface StatusCount { String getStatus(); long getTotal(); }

    @Query("SELECT c.status AS status, COUNT(c) AS total FROM SupportCase c WHERE " + VISIBLE + " GROUP BY c.status")
    List<StatusCount> countVisible(@Param("userId") Long userId, @Param("tenantId") Long tenantId, @Param("teacherId") Long teacherId,
                                   @Param("managedTenants") Collection<Long> managedTenants,
                                   @Param("overseenTenants") Collection<Long> overseenTenants);

    long countByTenantIdAndAssignedTeacherIdAndStatusIn(Long tenantId, Long assignedTeacherId, Collection<String> statuses);

    /** WhatsApp: the conversations these senders still have open, latest first. */
    @Query("""
            SELECT c FROM SupportCase c WHERE c.status NOT IN ('RESOLVED', 'CLOSED')
              AND (c.createdByUserId IN :userIds OR c.contactPhone = :phone) ORDER BY c.lastMessageAt DESC, c.id DESC""")
    List<SupportCase> openFrom(@Param("userIds") Collection<Long> userIds, @Param("phone") String phone);
}
