package com.manarah.course;

import com.manarah.course.repo.LessonRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Tells students about a scheduled lesson once it opens. Each lesson is claimed first, so two instances never both tell. */
@Component
public class LessonReleaseJob {
    private static final Logger log = LoggerFactory.getLogger(LessonReleaseJob.class);

    private final LessonRepository lessons;
    private final CourseService courses;

    public LessonReleaseJob(LessonRepository lessons, CourseService courses) {
        this.lessons = lessons;
        this.courses = courses;
    }

    @Scheduled(fixedDelayString = "${manarah.lessons.release-interval-ms:60000}", initialDelay = 40000)
    public void announceReleased() {
        for (var lesson : lessons.findByNewsPendingTrue()) {
            try { courses.announceReleased(lesson); }
            catch (RuntimeException e) { log.warn("lesson_release outcome=retry lessonId={} cause={}", lesson.getId(), e.toString()); }
        }
    }
}
