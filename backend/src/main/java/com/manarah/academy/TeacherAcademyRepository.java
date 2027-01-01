package com.manarah.academy;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.*;
public interface TeacherAcademyRepository extends JpaRepository<TeacherAcademy, Long> {
    Optional<TeacherAcademy> findByTenantId(Long tenantId);
    List<TeacherAcademy> findByTenantIdIn(java.util.Collection<Long> tenantIds);
    Optional<TeacherAcademy> findBySlug(String slug);
    Optional<TeacherAcademy> findByDefaultHomeTrue();
    Optional<TeacherAcademy> findFirstByManagerTenantIdIsNotNullOrderByIdAsc();
    /** Every space this head office ever made, deleted ones included — for money and history, not for listings. */
    List<TeacherAcademy> findByManagerTenantId(Long tenantId);
    List<TeacherAcademy> findByManagerTenantIdAndArchivedAtIsNull(Long tenantId);
    List<TeacherAcademy> findByOwnerUserIdAndArchivedAtIsNull(Long ownerUserId);
    List<TeacherAcademy> findByPublishedTrueOrderByNameAsc();

    interface PageCard {
        Long getId(); Long getTenantId(); Long getTeacherId(); String getSlug(); String getName(); String getTagline();
        String getSubject(); String getHeadline(); String getPhotoUrl();
    }

    /** The pages a visitor can open: published, not deleted, and the teacher is not blocked (AcademyAccess.teacherBlocked). */
    @Query("""
            SELECT a.id AS id, a.tenantId AS tenantId, a.teacherId AS teacherId, a.slug AS slug, a.name AS name, a.tagline AS tagline,
                   a.subject AS subject, a.headline AS headline, a.photoUrl AS photoUrl
            FROM TeacherAcademy a WHERE a.published = true AND a.archivedAt IS NULL
              AND NOT EXISTS (SELECT 1 FROM com.manarah.identity.domain.User u
                              WHERE u.id = COALESCE(a.teacherId, a.ownerUserId) AND u.blockedAt IS NOT NULL)
            ORDER BY a.name""")
    List<PageCard> publicPages();

    /** The teacher spaces this head office runs today (a deleted teacher is gone from here). */
    default List<TeacherAcademy> managedBy(Long tenantId) {
        return findByManagerTenantIdAndArchivedAtIsNull(tenantId);
    }

    /**
     * Every tenant whose people and courses should roll up into this tenant's own listings: its
     * own, plus one per academy it manages. Each academy lives in its own tenant, so without this
     * an admin who creates a teacher space would never see that teacher or their courses on the
     * staff / courses / dashboard pages — they'd surface only after entering the academy workspace.
     * A tenant that manages nothing gets back just itself, so nothing widens for students,
     * parents or teachers. A deleted teacher's space no longer rolls up.
     */
    default List<Long> visibleTenantIds(Long tenantId) {
        List<Long> ids = new ArrayList<>();
        ids.add(tenantId);
        for (TeacherAcademy a : managedBy(tenantId))
            if (!ids.contains(a.getTenantId())) ids.add(a.getTenantId());
        return ids;
    }
}
