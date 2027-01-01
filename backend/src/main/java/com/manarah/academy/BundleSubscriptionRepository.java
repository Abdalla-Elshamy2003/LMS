package com.manarah.academy;

import com.manarah.identity.domain.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface BundleSubscriptionRepository extends JpaRepository<BundleSubscription, Long> {
    Optional<BundleSubscription> findByBundleIdAndUserId(Long bundleId, Long userId);
    List<BundleSubscription> findByBundleIdAndStatus(Long bundleId, String status);

    /** One page of a package's subscribers, newest first, by status and by name or sign-in. */
    @Query(value = """
            select s as subscription, u as owner, c.code as code from BundleSubscription s
              left join User u on u.id = s.userId left join BundleAccessCode c on c.id = s.codeId
            where s.bundleId = :bundleId and (:status = '' or s.status = :status)
              and (:like = '' or lower(u.fullName) like :like escape '!' or lower(u.username) like :like escape '!'
                   or lower(u.email) like :like escape '!' or u.phone like :like escape '!')
            order by s.createdAt desc, s.id desc""",
           countQuery = """
            select count(s) from BundleSubscription s left join User u on u.id = s.userId
            where s.bundleId = :bundleId and (:status = '' or s.status = :status)
              and (:like = '' or lower(u.fullName) like :like escape '!' or lower(u.username) like :like escape '!'
                   or lower(u.email) like :like escape '!' or u.phone like :like escape '!')""")
    Page<SubscriberRow> search(@Param("bundleId") Long bundleId, @Param("status") String status, @Param("like") String like, Pageable page);
    interface SubscriberRow { BundleSubscription getSubscription(); User getOwner(); String getCode(); }

    @Query("select s.status as status, count(s) as total from BundleSubscription s where s.bundleId = :bundleId group by s.status")
    List<BundleAccessCodeRepository.StatusCount> countByStatus(@Param("bundleId") Long bundleId);

    /** Student accounts (the one each signs in with, never a linked seat) that have a place with any of these teachers. */
    @Query("""
            select u from User u where u.role = com.manarah.identity.domain.Role.STUDENT and u.status = 'ACTIVE' and u.primaryUserId is null
              and u.id in (select coalesce(x.primaryUserId, x.id) from Student st join User x on x.id = st.userId where st.tenantId in :tenants)
              and (:userId is null or u.id = :userId)
              and (:like = '' or lower(u.fullName) like :like escape '!' or lower(u.username) like :like escape '!'
                   or lower(u.email) like :like escape '!' or u.phone like :like escape '!')
            order by u.fullName, u.id""")
    List<User> studentsOf(@Param("tenants") Collection<Long> tenants, @Param("like") String like, @Param("userId") Long userId, Pageable page);

    List<BundleSubscription> findByUserIdAndStatus(Long userId, String status);
    List<BundleSubscription> findByUserIdIn(Collection<Long> userIds);
    long countByBundleIdAndStatus(Long bundleId, String status);
    long countByBundleIdInAndStatus(Collection<Long> bundleIds, String status);

    /** One student's subscription to one package, one change at a time until the transaction ends. */
    @Query(value = "select cast(pg_advisory_xact_lock(hashtextextended('package:' || :bundleId || ':' || :userId, 0)) as text)", nativeQuery = true)
    String lock(@Param("bundleId") Long bundleId, @Param("userId") Long userId);
}
