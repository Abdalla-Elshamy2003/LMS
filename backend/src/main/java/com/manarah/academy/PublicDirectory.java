package com.manarah.academy;

import com.manarah.course.domain.Course;
import com.manarah.course.repo.CourseRepository;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** The teacher pages a visitor may open, each with the courses it sells, read in two queries for any number of teachers. */
@Component
public class PublicDirectory {
    private final TeacherAcademyRepository academies;
    private final CourseRepository courses;

    public PublicDirectory(TeacherAcademyRepository academies, CourseRepository courses) {
        this.academies = academies; this.courses = courses;
    }

    public record Page(TeacherAcademyRepository.PageCard card, List<Course> courses) {}

    public List<Page> pages() {
        var cards = academies.publicPages();
        if (cards.isEmpty()) return List.of();
        var tenantIds = cards.stream().map(TeacherAcademyRepository.PageCard::getTenantId).toList();
        Map<Long, List<Course>> byTenant = courses.findByTenantIdIn(tenantIds).stream()
                .filter(c -> "ACTIVE".equals(c.getStatus())).collect(Collectors.groupingBy(Course::getTenantId));
        return cards.stream().map(card -> new Page(card, byTenant.getOrDefault(card.getTenantId(), List.of()).stream()
                .filter(c -> c.getTeacherId() != null && c.getTeacherId().equals(card.getTeacherId())).toList())).toList();
    }

    /** The same pages by academy id. */
    public Map<Long, Page> byId() {
        return pages().stream().collect(Collectors.toMap(p -> p.card().getId(), p -> p));
    }

    static Stream<String> grades(Page page) {
        return page.courses().stream().map(Course::getGradeLevel).filter(g -> g != null && !g.isBlank()).distinct();
    }
}
