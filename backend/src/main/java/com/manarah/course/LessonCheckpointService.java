package com.manarah.course;

import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.tenant.TenantContext;
import com.manarah.course.domain.LessonCheckpoint;
import com.manarah.course.domain.LessonCheckpointAnswer;
import com.manarah.course.domain.LessonMaterial;
import com.manarah.course.repo.LessonCheckpointAnswerRepository;
import com.manarah.course.repo.LessonCheckpointRepository;
import com.manarah.course.repo.LessonMaterialRepository;
import com.manarah.exam.AnswerGrader;
import com.manarah.exam.domain.Question;
import com.manarah.exam.domain.QuestionOption;
import com.manarah.exam.repo.QuestionOptionRepository;
import com.manarah.exam.repo.QuestionRepository;
import com.manarah.identity.domain.Role;
import com.manarah.security.UserPrincipal;
import com.manarah.student.repo.StudentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

/**
 * In-video checkpoint questions (§7/§9). A lesson's video pauses at each checkpoint's timestamp and
 * asks its question; checkpoints with no timestamp form the short end-of-lesson test. These are
 * formative — answers are recorded so the teacher can see who understood what, but they never feed
 * the gradebook, which stays driven by exams and homework.
 */
@Service
public class LessonCheckpointService {

    public record CheckpointOption(Long id, String text, Boolean correct) {}

    /** Teacher view: carries the answer key. */
    public record CheckpointView(Long id, Long questionId, Integer atSeconds, int position, String type, String stem,
                                 String imageKey, List<CheckpointOption> options, String correctAnswer,
                                 String explanation, long answered, long correctCount) {}

    /** Student view: same question, no key. */
    public record CheckpointPrompt(Long id, Integer atSeconds, int position, String type, String stem, String imageKey,
                                   List<CheckpointOption> options, Boolean myCorrect) {}

    public record CreateCheckpointRequest(Long questionId, Integer atSeconds, Integer position) {}

    public record AnswerRequest(List<Long> selectedOptions, String answerText) {}

    public record AnswerResult(boolean correct, String correctAnswer, String explanation) {}

    private final LessonCheckpointRepository checkpoints;
    private final LessonCheckpointAnswerRepository answers;
    private final QuestionRepository questions;
    private final QuestionOptionRepository options;
    private final StudentRepository students;
    private final LearningService learning;
    private final LessonMaterialRepository materials;
    private final com.manarah.exam.ExamService exams;

    public LessonCheckpointService(LessonCheckpointRepository checkpoints, LessonCheckpointAnswerRepository answers,
                                   QuestionRepository questions, QuestionOptionRepository options,
                                   StudentRepository students, LearningService learning,
                                   LessonMaterialRepository materials, com.manarah.exam.ExamService exams) {
        this.materials = materials;
        this.exams = exams;
        this.checkpoints = checkpoints;
        this.answers = answers;
        this.questions = questions;
        this.options = options;
        this.students = students;
        this.learning = learning;
    }

    // ---------- Teacher side ----------

    public List<CheckpointView> list(UserPrincipal actor, Long lessonId) {
        Long tenantId = TenantContext.require();
        learning.access(actor, learning.lessonCourse(actor, lessonId), true);
        List<LessonCheckpoint> rows = checkpoints.findByTenantIdAndLessonIdOrderByPositionAsc(tenantId, lessonId);
        if (rows.isEmpty()) return List.of();
        Map<Long, List<LessonCheckpointAnswer>> byCheckpoint = new HashMap<>();
        for (var a : answers.findByTenantIdAndCheckpointIdIn(tenantId, rows.stream().map(LessonCheckpoint::getId).toList()))
            byCheckpoint.computeIfAbsent(a.getCheckpointId(), k -> new ArrayList<>()).add(a);
        List<CheckpointView> out = new ArrayList<>();
        for (LessonCheckpoint c : rows) {
            Question q = questions.findByTenantIdAndId(tenantId, c.getQuestionId()).orElse(null);
            if (q == null) continue;
            var given = byCheckpoint.getOrDefault(c.getId(), List.of());
            out.add(new CheckpointView(c.getId(), q.getId(), c.getAtSeconds(), c.getPosition(), q.getType(), q.getStem(),
                    q.getImageKey(), optionsOf(tenantId, q.getId(), true), q.getCorrectAnswer(), q.getExplanation(),
                    given.size(), given.stream().filter(LessonCheckpointAnswer::isCorrect).count()));
        }
        return out;
    }

    @Transactional
    public CheckpointView add(UserPrincipal actor, Long lessonId, CreateCheckpointRequest req) {
        Long tenantId = TenantContext.require();
        learning.access(actor, learning.lessonCourse(actor, lessonId), true);
        if (req.questionId() == null) throw new BadRequestException("اختر سؤالاً من بنك الأسئلة");
        // The bank's own rule on who may use a question.
        if ("ESSAY".equals(exams.getQuestion(actor, req.questionId()).type()))
            throw new BadRequestException("السؤال المقالي محتاج تصحيح منك، فمكانه الامتحان أو الواجب مش جوه الدرس");
        if (req.atSeconds() != null && req.atSeconds() < 0) throw new BadRequestException("التوقيت لا يمكن أن يكون سالباً");
        if (req.atSeconds() != null && materials.findByTenantIdAndLessonId(tenantId, lessonId).stream().noneMatch(LessonCheckpointService::canPause))
            throw new BadRequestException("الدرس ده مفيهوش فيديو نقدر نوقفه عند ثانية معيّنة — سيب التوقيت فاضي والسؤال هيظهر للطالب بعد الدرس");
        if (checkpoints.countByTenantIdAndLessonId(tenantId, lessonId) >= 50)
            throw new BadRequestException("الحد الأقصى 50 سؤالاً للدرس الواحد");
        LessonCheckpoint c = new LessonCheckpoint();
        c.setTenantId(tenantId);
        c.setLessonId(lessonId);
        c.setQuestionId(req.questionId());
        c.setAtSeconds(req.atSeconds());
        c.setPosition(req.position() != null ? req.position()
                : (int) checkpoints.countByTenantIdAndLessonId(tenantId, lessonId));
        c.setCreatedAt(Instant.now());
        checkpoints.save(c);
        Question q = questions.findByTenantIdAndId(tenantId, c.getQuestionId()).orElseThrow();
        return new CheckpointView(c.getId(), q.getId(), c.getAtSeconds(), c.getPosition(), q.getType(), q.getStem(),
                q.getImageKey(), optionsOf(tenantId, q.getId(), true), q.getCorrectAnswer(), q.getExplanation(), 0, 0);
    }

    /** Only a video our own player runs can stop at a second; YouTube, Vimeo and the DRM host play in their own frame. */
    private static boolean canPause(LessonMaterial m) {
        if (!"VIDEO".equals(m.getType())) return false;
        if (m.getVideoAssetId() != null || m.getFileKey() != null && !m.getFileKey().isBlank()) return true;
        String url = m.getUrl() == null ? "" : m.getUrl().toLowerCase(Locale.ROOT);
        return !url.isBlank() && !url.matches("https?://([\\w-]+\\.)*(youtube\\.com|youtube-nocookie\\.com|youtu\\.be|vimeo\\.com|vdocipher\\.com)(/.*)?");
    }

    @Transactional
    public void remove(UserPrincipal actor, Long checkpointId) {
        Long tenantId = TenantContext.require();
        LessonCheckpoint c = checkpoints.findByTenantIdAndId(tenantId, checkpointId)
                .orElseThrow(() -> NotFoundException.of("السؤال", checkpointId));
        learning.access(actor, learning.lessonCourse(actor, c.getLessonId()), true);
        answers.deleteByTenantIdAndCheckpointIdIn(tenantId, List.of(checkpointId));
        checkpoints.delete(c);
    }

    // ---------- Student side ----------

    public List<CheckpointPrompt> forStudent(UserPrincipal actor, Long lessonId) {
        Long tenantId = TenantContext.require();
        learning.access(actor, learning.lessonCourse(actor, lessonId), false);
        learning.requireReleasedLesson(actor, lessonId);
        Long studentId = actor.getRole() == Role.STUDENT ? ownStudentId(actor) : null;
        List<CheckpointPrompt> out = new ArrayList<>();
        for (LessonCheckpoint c : checkpoints.findByTenantIdAndLessonIdOrderByPositionAsc(tenantId, lessonId)) {
            Question q = questions.findByTenantIdAndId(tenantId, c.getQuestionId()).orElse(null);
            if (q == null) continue;
            Boolean mine = studentId == null ? null : answers
                    .findByTenantIdAndCheckpointIdAndStudentId(tenantId, c.getId(), studentId)
                    .map(LessonCheckpointAnswer::isCorrect).orElse(null);
            out.add(new CheckpointPrompt(c.getId(), c.getAtSeconds(), c.getPosition(), q.getType(), q.getStem(),
                    q.getImageKey(), optionsOf(tenantId, q.getId(), false), mine));
        }
        return out;
    }

    @Transactional
    public AnswerResult answer(UserPrincipal actor, Long checkpointId, AnswerRequest req) {
        Long tenantId = TenantContext.require();
        LessonCheckpoint c = checkpoints.findByTenantIdAndId(tenantId, checkpointId)
                .orElseThrow(() -> NotFoundException.of("السؤال", checkpointId));
        learning.access(actor, learning.lessonCourse(actor, c.getLessonId()), false);
        learning.requireReleasedLesson(actor, c.getLessonId());
        Long studentId = ownStudentId(actor);
        Question q = questions.findByTenantIdAndId(tenantId, c.getQuestionId())
                .orElseThrow(() -> NotFoundException.of("السؤال", c.getQuestionId()));

        boolean correct = grade(tenantId, q, req);
        answers.lockStudent(studentId);
        var row = answers.findByTenantIdAndCheckpointIdAndStudentId(tenantId, checkpointId, studentId)
                .orElseGet(() -> {
                    var fresh = new LessonCheckpointAnswer();
                    fresh.setTenantId(tenantId);
                    fresh.setCheckpointId(checkpointId);
                    fresh.setStudentId(studentId);
                    return fresh;
                });
        row.setCorrect(correct);
        row.setAnswerText(req.answerText());
        row.setAnsweredAt(Instant.now());
        try { answers.saveAndFlush(row); }
        catch (org.springframework.dao.DataIntegrityViolationException sentTwice) {
            throw new ConflictException("إجابتك بتتبعت بالفعل — استنى ثانية وجرّب تاني");
        }
        return new AnswerResult(correct, correct ? null : keyOf(tenantId, q), q.getExplanation());
    }

    // ---------- helpers ----------

    private boolean grade(Long tenantId, Question q, AnswerRequest req) {
        List<Long> key = !AnswerGrader.usesOptions(q.getType()) ? List.of()
                : options.findByTenantIdAndQuestionIdOrderByPosition(tenantId, q.getId()).stream()
                        .filter(QuestionOption::isCorrect).map(QuestionOption::getId).toList();
        // An essay needs a human: it is kept, but never marked right on its own.
        return Boolean.TRUE.equals(AnswerGrader.isCorrect(q.getType(), q.getCorrectAnswer(), key, req.answerText(), req.selectedOptions()));
    }

    private String keyOf(Long tenantId, Question q) {
        // Alternatives are kept as "a|b"; the student reads them as "a أو b".
        if (!AnswerGrader.usesOptions(q.getType())) return q.getCorrectAnswer() == null ? null : q.getCorrectAnswer().replaceAll("\\s*\\|\\s*", " أو ");
        return options.findByTenantIdAndQuestionIdOrderByPosition(tenantId, q.getId()).stream()
                .filter(QuestionOption::isCorrect).map(QuestionOption::getText)
                .reduce((a, b) -> a + "، " + b).orElse(null);
    }

    private List<CheckpointOption> optionsOf(Long tenantId, Long questionId, boolean withKey) {
        return options.findByTenantIdAndQuestionIdOrderByPosition(tenantId, questionId).stream()
                .map(o -> new CheckpointOption(o.getId(), o.getText(), withKey ? o.isCorrect() : null))
                .toList();
    }

    private Long ownStudentId(UserPrincipal actor) {
        return students.findByTenantIdAndUserId(actor.getTenantId(), actor.getId())
                .map(s -> s.getId())
                .orElseThrow(() -> new BadRequestException("هذا الحساب غير مرتبط بطالب"));
    }
}
