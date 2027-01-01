package com.manarah.exam;

import com.manarah.common.events.DomainEvents;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.tenant.TenantContext;
import com.manarah.common.util.Json;
import com.manarah.common.web.PageResponse;
import com.manarah.course.domain.Course;
import com.manarah.course.repo.CourseRepository;
import com.manarah.exam.ExamDtos.*;
import com.manarah.exam.domain.*;
import com.manarah.exam.repo.*;
import com.manarah.identity.domain.Role;
import com.manarah.security.UserPrincipal;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
public class ExamService {

    private static final Set<String> QUESTION_TYPES = Set.of("MCQ", "MULTI_SELECT", "TRUE_FALSE", "FILL_BLANK", "SHORT_ANSWER", "ESSAY", "NUMERIC");
    private static final Set<String> RESULT_POLICIES = Set.of("NEVER", "AFTER_SUBMIT", "AFTER_CLOSE");
    private static final Set<String> EVENT_TYPES = Set.of("TAB_HIDDEN", "TAB_VISIBLE", "FULLSCREEN_EXIT", "FULLSCREEN_ENTER",
            "COPY_BLOCKED", "PASTE_BLOCKED", "RESUME", "WINDOW_BLUR");
    private static final Set<String> VISIBLE_TO_STUDENTS = Set.of("PUBLISHED", "CLOSED");
    private static final int MAX_EVENTS = 300;

    private final QuestionRepository questions;
    private final QuestionOptionRepository options;
    private final ExamRepository exams;
    private final ExamQuestionRepository examQuestions;
    private final StudentExamRepository studentExams;
    private final StudentAnswerRepository studentAnswers;
    private final CourseRepository courses;
    private final com.manarah.student.repo.StudentRepository students;
    private final com.manarah.enrollment.repo.EnrollmentRepository enrollments;
    private final org.springframework.context.ApplicationEventPublisher events;
    private final AiQuestionGenerator aiQuestionGenerator;
    private final com.manarah.academy.TeacherAcademyRepository academies;
    private final com.manarah.course.repo.LessonCheckpointRepository checkpoints;
    private final com.manarah.gradebook.repo.GradeItemRepository gradeItems;
    private final com.manarah.common.storage.UploadOwnership uploadOwnership;
    /** Field-injected (lazily) so the exam service does not pull the notification graph into its constructor. */
    @org.springframework.beans.factory.annotation.Autowired @org.springframework.context.annotation.Lazy
    private com.manarah.notification.NotificationService notifications;

    public ExamService(QuestionRepository questions, QuestionOptionRepository options, ExamRepository exams,
                       ExamQuestionRepository examQuestions, StudentExamRepository studentExams,
                       StudentAnswerRepository studentAnswers, CourseRepository courses,
                       com.manarah.student.repo.StudentRepository students,
                       com.manarah.enrollment.repo.EnrollmentRepository enrollments,
                       org.springframework.context.ApplicationEventPublisher events,
                       AiQuestionGenerator aiQuestionGenerator,
                       com.manarah.academy.TeacherAcademyRepository academies,
                       com.manarah.course.repo.LessonCheckpointRepository checkpoints,
                       com.manarah.gradebook.repo.GradeItemRepository gradeItems,
                       com.manarah.common.storage.UploadOwnership uploadOwnership) {
        this.checkpoints = checkpoints;
        this.gradeItems = gradeItems;
        this.uploadOwnership = uploadOwnership;
        this.academies = academies;
        this.questions = questions;
        this.options = options;
        this.exams = exams;
        this.examQuestions = examQuestions;
        this.studentExams = studentExams;
        this.studentAnswers = studentAnswers;
        this.courses = courses;
        this.students = students;
        this.enrollments = enrollments;
        this.events = events;
        this.aiQuestionGenerator = aiQuestionGenerator;
    }

    /** All exams for the courses this student is enrolled in, each tagged with that student's own
     *  attempt status/score — used for a student's own view and for parent/staff viewers who are
     *  authorized to see this particular student (see StudentAccessPolicy). */
    public List<StudentExamRow> forStudent(Long studentId) {
        Long tenantId = TenantContext.require();
        Set<Long> courseIds = enrollments.findByTenantIdAndStudentId(tenantId, studentId).stream()
                .filter(e -> Set.of("ACTIVE", "COMPLETED").contains(e.getStatus())).map(e -> e.getCourseId()).collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));
        Map<Long, StudentExam> attempts = attemptsOf(tenantId, studentId);
        Map<Long, String> titles = courseTitles(tenantId, courseIds);
        return exams.findByTenantIdAndCourseIdIn(tenantId, courseIds).stream()
                .filter(e -> VISIBLE_TO_STUDENTS.contains(e.getStatus()))
                .map(e -> {
                    StudentExam a = attempts.get(e.getId());
                    boolean marked = isMarked(a);
                    return new StudentExamRow(e.getId(), e.getTitle(), titles.getOrDefault(e.getCourseId(), "—"),
                            a == null ? "NOT_STARTED" : a.getStatus(), marked ? a.getScore() : null,
                            marked ? a.getMaxScore() : null, marked ? percent(a) : null);
                }).toList();
    }

    private Map<Long, StudentExam> attemptsOf(Long tenantId, Long studentId) {
        Map<Long, StudentExam> byExam = new HashMap<>();
        for (StudentExam a : studentExams.findByTenantIdAndStudentId(tenantId, studentId)) byExam.put(a.getExamId(), a);
        return byExam;
    }

    private Map<Long, String> courseTitles(Long tenantId, Collection<Long> courseIds) {
        Map<Long, String> titles = new HashMap<>();
        for (Course c : courses.findAllById(courseIds)) if (tenantId.equals(c.getTenantId())) titles.put(c.getId(), c.getTitle());
        return titles;
    }

    /** Every question has its mark. Until then the score is a partial sum that nobody outside the staff should read. */
    private static boolean isMarked(StudentExam a) {
        return a != null && "GRADED".equals(a.getStatus());
    }

    private static double percent(StudentExam a) {
        return a.getMaxScore() > 0 ? round1(a.getScore() / a.getMaxScore() * 100) : 0;
    }

    /** Drafts (not yet saved) via AI — the caller reviews/edits then saves each via createQuestion. */
    public List<CreateQuestionRequest> generateQuestions(AiGenerateQuestionsRequest req) {
        return aiQuestionGenerator.generate(req.subject(), req.topic(), req.difficulty(), req.type(),
                req.count() != null ? req.count() : 5);
    }

    public List<CreateQuestionRequest> generateQuestionsFromFile(org.springframework.web.multipart.MultipartFile file, String subject,
                                                                 String focus, String difficulty, String type, int count) {
        return aiQuestionGenerator.generateFromFile(file, subject, focus, difficulty, type, count);
    }

    /** Per-exam analytics for the teacher: attempts, averages, distribution, item analysis and each student's result. */
    public ExamAnalytics analytics(Long examId) {
        Long tenantId = TenantContext.require();
        Exam exam = exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        var attempts = studentExams.findByTenantIdAndExamId(tenantId, examId);
        List<ExamResultRow> rows = new ArrayList<>();
        List<Double> percents = new ArrayList<>();
        long submitted = 0, pendingManual = 0, flagged = 0;
        int[] distribution = new int[5];
        Map<Long, String> names = new HashMap<>();
        students.findAllById(attempts.stream().map(StudentExam::getStudentId).toList()).forEach(st -> names.put(st.getId(), st.getFullName()));
        for (StudentExam se : attempts) {
            String name = names.getOrDefault(se.getStudentId(), "طالب");
            double pct = percent(se);
            boolean done = "SUBMITTED".equals(se.getStatus()) || "GRADED".equals(se.getStatus());
            if (done) submitted++;
            // An unmarked essay counts zero so far; it would drag the averages down until the teacher gets to it.
            if (isMarked(se)) { percents.add(pct); distribution[Math.min(4, (int) Math.floor(pct / 20))]++; }
            if (se.isNeedsManualGrade()) pendingManual++;
            int eventCount = integrityEvents(se).size();
            if (se.getTabSwitches() >= 3 || se.getFullscreenExits() >= 2) flagged++;
            Long duration = se.getStartedAt() == null ? null
                    : ChronoUnit.SECONDS.between(se.getStartedAt(), se.getSubmittedAt() != null ? se.getSubmittedAt() : Instant.now());
            rows.add(new ExamResultRow(se.getId(), se.getStudentId(), name, se.getStatus(),
                    se.getScore(), se.getMaxScore(), pct, se.getTabSwitches(), se.isNeedsManualGrade(),
                    se.getStartedAt(), se.getSubmittedAt(), duration, se.getFullscreenExits(), eventCount));
        }
        double avg = percents.isEmpty() ? 0 : round1(percents.stream().mapToDouble(Double::doubleValue).average().orElse(0));
        double hi = percents.stream().mapToDouble(Double::doubleValue).max().orElse(0);
        double lo = percents.stream().mapToDouble(Double::doubleValue).min().orElse(0);
        double median = 0;
        if (!percents.isEmpty()) {
            List<Double> sorted = new ArrayList<>(percents); Collections.sort(sorted);
            int n = sorted.size();
            median = round1(n % 2 == 1 ? sorted.get(n / 2) : (sorted.get(n / 2 - 1) + sorted.get(n / 2)) / 2);
        }
        long passed = percents.stream().filter(p -> p >= exam.getPassPercent()).count();
        double passRate = percents.isEmpty() ? 0 : round1(passed * 100.0 / percents.size());
        List<Integer> dist = new ArrayList<>(); for (int d : distribution) dist.add(d);
        return new ExamAnalytics(attempts.size(), submitted, avg, hi, lo, median, passRate, pendingManual, flagged,
                dist, questionStats(exam, attempts), rows);
    }

    private List<QuestionStat> questionStats(Exam exam, List<StudentExam> attempts) {
        Long tenantId = exam.getTenantId();
        List<Long> doneIds = attempts.stream().filter(a -> !"IN_PROGRESS".equals(a.getStatus()) && !"NOT_STARTED".equals(a.getStatus()))
                .map(StudentExam::getId).toList();
        Map<Long, List<StudentAnswer>> byQuestion = new HashMap<>();
        if (!doneIds.isEmpty())
            for (StudentAnswer a : studentAnswers.findByTenantIdAndStudentExamIdIn(tenantId, doneIds))
                byQuestion.computeIfAbsent(a.getQuestionId(), k -> new ArrayList<>()).add(a);
        Map<Long, Double> points = pointsMap(exam);
        List<QuestionStat> stats = new ArrayList<>();
        List<ExamQuestion> examItems = examQuestions.findByTenantIdAndExamIdOrderByPosition(tenantId, exam.getId());
        Map<Long, Question> byId = questionsById(tenantId, examItems.stream().map(ExamQuestion::getQuestionId).toList());
        for (ExamQuestion eq : examItems) {
            Question q = byId.get(eq.getQuestionId());
            if (q == null) continue;
            List<StudentAnswer> answers = byQuestion.getOrDefault(q.getId(), List.of());
            long answered = answers.stream().filter(a -> (a.getAnswerText() != null && !a.getAnswerText().isBlank())
                    || (a.getSelectedOptions() != null && !Json.readLongList(a.getSelectedOptions()).isEmpty())).count();
            long correct = answers.stream().filter(a -> Boolean.TRUE.equals(a.getCorrect())).count();
            double max = points.getOrDefault(q.getId(), q.getPoints());
            double avgPts = answers.isEmpty() ? 0 : round1(answers.stream().mapToDouble(StudentAnswer::getAwardedPoints).average().orElse(0));
            stats.add(new QuestionStat(q.getId(), q.getStem(), q.getType(), max, answered, correct,
                    answers.isEmpty() ? 0 : round1(correct * 100.0 / answers.size()), avgPts));
        }
        return stats;
    }

    // ================= Question bank =================

    private void validateQuestion(CreateQuestionRequest req) {
        if (!QUESTION_TYPES.contains(req.type()) || !Set.of("EASY", "MEDIUM", "HARD").contains(req.difficulty()))
            throw new BadRequestException("نوع السؤال أو الصعوبة غير صالح");
        if (req.stem() == null || req.stem().isBlank() || req.stem().length() > 10000) throw new BadRequestException("اكتب نص السؤال (حتى 10000 حرف)");
        if (req.points() != null && (!Double.isFinite(req.points()) || req.points() <= 0 || req.points() > 10000)) throw new BadRequestException("درجة السؤال يجب أن تكون موجبة وحتى 10000");
        if (AnswerGrader.usesOptions(req.type())) {
            if (req.options() == null || req.options().size() < 2 || req.options().size() > 20 || req.options().stream().anyMatch(o -> o == null || o.text() == null || o.text().isBlank())) throw new BadRequestException("أضف اختيارين صالحين على الأقل");
            long correct = req.options().stream().filter(OptionInput::correct).count();
            if (correct == 0) throw new BadRequestException("حدّد الإجابة الصحيحة للسؤال");
            if (!"MULTI_SELECT".equals(req.type()) && correct != 1)
                throw new BadRequestException("السؤال ده ليه إجابة صحيحة واحدة بس — لو فيه أكتر من إجابة صح اختار نوع «اختيار متعدد الإجابات»");
            // Two options reading the same leave the student guessing which one the teacher meant.
            long distinct = req.options().stream().map(o -> o.text().trim().replaceAll("\\s+", " ").toLowerCase()).distinct().count();
            if (distinct != req.options().size()) throw new BadRequestException("فيه اختيارين مكتوبين زي بعض — غيّر واحد منهم");
            if ("TRUE_FALSE".equals(req.type()) && req.options().size() != 2) throw new BadRequestException("سؤال صح/خطأ يحتوي على اختيارين فقط");
        } else if (!"ESSAY".equals(req.type())) {
            if (req.correctAnswer() == null || req.correctAnswer().isBlank()) throw new BadRequestException("اكتب الإجابة النموذجية ليتم التصحيح تلقائياً");
            if ("NUMERIC".equals(req.type())) {
                try { Double.parseDouble(req.correctAnswer().trim()); } catch (NumberFormatException e) { throw new BadRequestException("الإجابة الرقمية يجب أن تكون رقماً"); }
            }
        }
        if (req.explanation() != null && req.explanation().length() > 5000) throw new BadRequestException("الشرح أطول من الحد المسموح");
    }

    @Transactional
    public QuestionView createQuestion(UserPrincipal actor, CreateQuestionRequest req) {
        Long tenantId = TenantContext.require();
        validateQuestion(req);
        requireImage(actor, req.imageKey(), null);
        Question q = new Question();
        q.setTenantId(tenantId);
        apply(q, req);
        q.setCreatedBy(actor.getId());
        questions.save(q);
        saveOptions(tenantId, q, req);
        return toQuestionView(actor, q);
    }

    private void requireImage(UserPrincipal actor, String key, String existingKey) {
        requireFileKey(key, actor.getTenantId(), "exams");
        uploadOwnership.requireOwned(actor, key, existingKey);
    }

    private void apply(Question q, CreateQuestionRequest req) {
        q.setSubject(nn(req.subject()));
        q.setChapter(nn(req.chapter()));
        q.setLesson(nn(req.lesson()));
        q.setDifficulty(req.difficulty());
        q.setType(req.type());
        q.setStem(req.stem().trim());
        q.setPoints(req.points() != null ? req.points() : 1);
        q.setCorrectAnswer(AnswerGrader.usesOptions(req.type()) || "ESSAY".equals(req.type()) ? null : req.correctAnswer().trim());
        q.setLearningObjective(nn(req.learningObjective()));
        q.setTags(nn(req.tags()));
        q.setExplanation(nn(req.explanation()));
        q.setImageKey(nn(req.imageKey()));
    }

    private void saveOptions(Long tenantId, Question q, CreateQuestionRequest req) {
        if (!AnswerGrader.usesOptions(req.type()) || req.options() == null) return;
        int pos = 0;
        for (OptionInput oi : req.options()) {
            QuestionOption o = new QuestionOption();
            o.setTenantId(tenantId);
            o.setQuestionId(q.getId());
            o.setText(oi.text().trim());
            o.setCorrect(oi.correct());
            o.setPosition(pos++);
            options.save(o);
        }
    }

    /** Editing is blocked once any exam containing this question has student attempts: changing the key
     *  after students answered would silently rewrite their results. */
    @Transactional
    public QuestionView updateQuestion(UserPrincipal actor, Long id, CreateQuestionRequest req) {
        Long tenantId = TenantContext.require();
        Question q = questions.findByTenantIdAndId(tenantId, id).orElseThrow(() -> NotFoundException.of("السؤال", id));
        requireEditable(actor, q);
        validateQuestion(req);
        requireImage(actor, req.imageKey(), q.getImageKey());
        for (ExamQuestion eq : examQuestions.findByTenantIdAndQuestionId(tenantId, id))
            if (studentExams.countByTenantIdAndExamId(tenantId, eq.getExamId()) > 0)
                throw new BadRequestException("لا يمكن تعديل سؤال أجاب عنه طلاب بالفعل؛ أنشئ نسخة جديدة منه");
        apply(q, req);
        questions.save(q);
        options.deleteByQuestionId(q.getId());
        saveOptions(tenantId, q, req);
        // Keep exam totals in sync when the base points changed and no override exists.
        for (ExamQuestion eq : examQuestions.findByTenantIdAndQuestionId(tenantId, id)) recomputeTotal(tenantId, eq.getExamId());
        return toQuestionView(actor, q);
    }

    @Transactional
    public void deleteQuestion(UserPrincipal actor, Long id) {
        Long tenantId = TenantContext.require();
        Question q = questions.findByTenantIdAndId(tenantId, id).orElseThrow(() -> NotFoundException.of("السؤال", id));
        requireEditable(actor, q);
        if (!examQuestions.findByTenantIdAndQuestionId(tenantId, id).isEmpty())
            throw new BadRequestException("السؤال مستخدم في امتحان؛ أزله من الامتحان أولاً");
        if (!checkpoints.findByTenantIdAndQuestionId(tenantId, id).isEmpty())
            throw new BadRequestException("السؤال مستخدم جوه درس — شيله من أسئلة الدرس الأول");
        options.deleteByQuestionId(id);
        questions.delete(q);
    }

    public PageResponse<QuestionView> searchQuestions(UserPrincipal actor, String subject, String difficulty, String type,
                                                      String q, boolean mine, int page, int size) {
        Long tenantId = TenantContext.require();
        boolean teacher = sharesBank(actor);
        Long ownerId = mine && actor != null ? actor.getId() : null;
        var p = questions.search(tenantId, nn(subject), nn(difficulty), nn(type), nn(q), ownerId,
                teacher ? 1 : 0, teacher ? actor.getId() : -1L, teacher ? mySubjects(tenantId, actor.getId()) : NO_SUBJECTS,
                PageRequest.of(page, Math.max(1, Math.min(200, size))));
        List<QuestionView> views = toQuestionViews(tenantId, p.getContent(), q1 -> !teacher || actor.getId().equals(q1.getCreatedBy()));
        return PageResponse.of(new org.springframework.data.domain.PageImpl<>(views, p.getPageable(), p.getTotalElements()), v -> v);
    }

    /** In a school several teachers write into one bank. Inside a teacher's own academy the whole bank is theirs. */
    private boolean sharesBank(UserPrincipal actor) {
        return actor.getRole() == Role.TEACHER && academies.findByTenantId(actor.getTenantId()).isEmpty();
    }

    /** What a teacher may open or put in an exam is exactly what the bank search shows them. */
    private void requireReadable(UserPrincipal actor, Question q) {
        if (sharesBank(actor) && !actor.getId().equals(q.getCreatedBy())
                && !mySubjects(actor.getTenantId(), actor.getId()).contains(q.getSubject()))
            throw new ForbiddenException("السؤال ده بتاع مدرس تاني");
    }

    private void requireEditable(UserPrincipal actor, Question q) {
        if (sharesBank(actor) && !actor.getId().equals(q.getCreatedBy()))
            throw new ForbiddenException("السؤال ده كتبه مدرس تاني، فتقدر تستخدمه بس مش تغيّره — اعمل سؤال جديد بصيغتك");
    }

    /** Placeholder so the {@code IN} clause is never handed an empty list; it matches no real subject (and, unlike NUL, PostgreSQL accepts it). */
    private static final List<String> NO_SUBJECTS = List.of("\uE000");

    /** The subjects a teacher actually teaches, taken from their own courses. */
    private List<String> mySubjects(Long tenantId, Long teacherId) {
        List<String> subjects = courses.findByTenantIdAndTeacherId(tenantId, teacherId).stream()
                .map(Course::getSubject)
                .filter(s -> s != null && !s.isBlank())
                .distinct()
                .toList();
        return subjects.isEmpty() ? NO_SUBJECTS : subjects;
    }

    public QuestionView getQuestion(UserPrincipal actor, Long id) {
        Question q = questions.findByTenantIdAndId(TenantContext.require(), id).orElseThrow(() -> NotFoundException.of("السؤال", id));
        requireReadable(actor, q);
        return toQuestionView(actor, q);
    }

    // ================= Exam authoring =================

    public List<ExamSummary> list() {
        Long tenantId = TenantContext.require();
        return toExamSummaries(tenantId, exams.findByTenantId(tenantId));
    }

    public ExamDetail get(Long examId) {
        Long tenantId = TenantContext.require();
        Exam exam = exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        List<ExamQuestion> items = examQuestions.findByTenantIdAndExamIdOrderByPosition(tenantId, examId);
        Map<Long, Question> byId = questionsById(tenantId, items.stream().map(ExamQuestion::getQuestionId).toList());
        items = items.stream().filter(eq -> byId.containsKey(eq.getQuestionId())).toList();
        List<QuestionView> qs = toQuestionViews(tenantId, items.stream().map(eq -> byId.get(eq.getQuestionId())).toList(), q -> false);
        List<Double> overrides = new ArrayList<>();
        for (ExamQuestion eq : items) overrides.add(eq.getPointsOverride());
        return new ExamDetail(toExamSummary(exam), exam.getDescription(), exam.isShuffleQuestions(), exam.isShuffleOptions(),
                exam.isFullscreen(), exam.isDisableCopy(), exam.isDetectTabSwitch(), exam.getStartAt(), exam.getEndAt(), qs,
                exam.getShowResults(), exam.isShowCorrectAnswers(), overrides);
    }

    @Transactional
    public ExamDetail create(UserPrincipal actor, CreateExamRequest req) {
        Long tenantId = TenantContext.require();
        requireCourse(tenantId, req.courseId());
        requireFileKey(req.pdfKey(), tenantId, "exams");
        uploadOwnership.requireOwned(actor, req.pdfKey(), null);
        if (req.title() == null || req.title().isBlank() || req.title().length() > 200) throw new BadRequestException("اكتب عنواناً للامتحان (حتى 200 حرف)");
        if (req.durationMinutes() != null && (req.durationMinutes() < 1 || req.durationMinutes() > 600)) throw new BadRequestException("مدة الامتحان من دقيقة إلى 600 دقيقة");
        if (req.passPercent() != null && (!Double.isFinite(req.passPercent()) || req.passPercent() < 0 || req.passPercent() > 100)) throw new BadRequestException("نسبة النجاح من صفر إلى 100");
        if (req.startAt() != null && req.endAt() != null && !req.endAt().isAfter(req.startAt())) throw new BadRequestException("موعد النهاية يجب أن يأتي بعد البداية");
        if (req.showResults() != null && !RESULT_POLICIES.contains(req.showResults())) throw new BadRequestException("سياسة عرض النتائج غير صالحة");
        Exam e = new Exam();
        e.setTenantId(tenantId);
        e.setCourseId(req.courseId());
        e.setTitle(req.title().trim());
        e.setDescription(nn(req.description()));
        e.setDurationMinutes(req.durationMinutes() != null ? req.durationMinutes() : 60);
        e.setPassPercent(req.passPercent() != null ? req.passPercent() : 50);
        e.setShuffleQuestions(req.shuffleQuestions() == null || req.shuffleQuestions());
        e.setShuffleOptions(req.shuffleOptions() == null || req.shuffleOptions());
        e.setFullscreen(Boolean.TRUE.equals(req.fullscreen()));
        e.setDisableCopy(Boolean.TRUE.equals(req.disableCopy()));
        e.setDetectTabSwitch(Boolean.TRUE.equals(req.detectTabSwitch()));
        e.setStartAt(req.startAt());
        e.setEndAt(req.endAt());
        e.setPdfKey(req.pdfKey());
        e.setShowResults(req.showResults() != null ? req.showResults() : "AFTER_SUBMIT");
        e.setShowCorrectAnswers(req.showCorrectAnswers() == null || req.showCorrectAnswers());
        e.setCreatedBy(actor.getId());
        exams.save(e);
        return get(e.getId());
    }

    /** An exam belongs to a course: without one nobody but the admins could open it, and no student would ever see it. */
    private void requireCourse(Long tenantId, Long courseId) {
        if (courseId == null) throw new BadRequestException("اختر الكورس اللي الامتحان تبعه");
        courses.findByTenantIdAndId(tenantId, courseId).filter(c -> !Course.DELETED.equals(c.getStatus()))
                .orElseThrow(() -> NotFoundException.of("الكورس", courseId));
    }

    /** Settings that only affect *future* visibility (schedule end, review policy, title) may change at any
     *  time; anything that changes what a student sees while answering is frozen once attempts exist. */
    @Transactional
    public ExamDetail update(UserPrincipal actor, Long examId, UpdateExamRequest req) {
        Long tenantId = TenantContext.require();
        Exam e = exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        boolean hasAttempts = studentExams.countByTenantIdAndExamId(tenantId, examId) > 0;
        if (req.title() != null) { if (req.title().isBlank() || req.title().length() > 200) throw new BadRequestException("عنوان غير صالح"); e.setTitle(req.title().trim()); }
        if (req.description() != null) e.setDescription(nn(req.description()));
        if (req.showResults() != null) { if (!RESULT_POLICIES.contains(req.showResults())) throw new BadRequestException("سياسة عرض النتائج غير صالحة"); e.setShowResults(req.showResults()); }
        if (req.showCorrectAnswers() != null) e.setShowCorrectAnswers(req.showCorrectAnswers());
        if (req.courseId() != null && !req.courseId().equals(e.getCourseId())) {
            if (hasAttempts) throw new BadRequestException("لا يمكن نقل الامتحان لكورس تاني بعد بدء المحاولات");
            requireCourse(tenantId, req.courseId());
            e.setCourseId(req.courseId());
        }
        boolean clearBoth = Boolean.TRUE.equals(req.clearSchedule());
        boolean clearStart = clearBoth || Boolean.TRUE.equals(req.clearStart());
        if ((clearStart && e.getStartAt() != null || req.startAt() != null) && hasAttempts)
            throw new BadRequestException("لا يمكن تغيير موعد البداية بعد بدء المحاولات");
        if (clearStart) e.setStartAt(null);
        if (clearBoth || Boolean.TRUE.equals(req.clearEnd())) e.setEndAt(null);
        if (req.startAt() != null) e.setStartAt(req.startAt());
        if (req.endAt() != null) e.setEndAt(req.endAt());
        replacePaper(actor, e, req, hasAttempts);
        if (e.getStartAt() != null && e.getEndAt() != null && !e.getEndAt().isAfter(e.getStartAt())) throw new BadRequestException("موعد النهاية يجب أن يأتي بعد البداية");
        if (req.passPercent() != null) { if (!Double.isFinite(req.passPercent()) || req.passPercent() < 0 || req.passPercent() > 100) throw new BadRequestException("نسبة النجاح من صفر إلى 100"); e.setPassPercent(req.passPercent()); }
        boolean frozen = req.durationMinutes() != null || req.shuffleQuestions() != null || req.shuffleOptions() != null
                || req.fullscreen() != null || req.disableCopy() != null || req.detectTabSwitch() != null;
        if (frozen && hasAttempts) throw new BadRequestException("إعدادات المحاولة (المدة والترتيب والحماية) تُجمَّد بعد بدء الطلاب");
        if (req.durationMinutes() != null) { if (req.durationMinutes() < 1 || req.durationMinutes() > 600) throw new BadRequestException("مدة الامتحان من دقيقة إلى 600 دقيقة"); e.setDurationMinutes(req.durationMinutes()); }
        if (req.shuffleQuestions() != null) e.setShuffleQuestions(req.shuffleQuestions());
        if (req.shuffleOptions() != null) e.setShuffleOptions(req.shuffleOptions());
        if (req.fullscreen() != null) e.setFullscreen(req.fullscreen());
        if (req.disableCopy() != null) e.setDisableCopy(req.disableCopy());
        if (req.detectTabSwitch() != null) e.setDetectTabSwitch(req.detectTabSwitch());
        e.setUpdatedAt(Instant.now());
        exams.save(e);
        return get(examId);
    }

    private void replacePaper(UserPrincipal actor, Exam e, UpdateExamRequest req, boolean hasAttempts) {
        boolean clear = Boolean.TRUE.equals(req.clearPdf()) && e.getPdfKey() != null;
        boolean replace = req.pdfKey() != null && !req.pdfKey().isBlank() && !req.pdfKey().equals(e.getPdfKey());
        if (!clear && !replace) return;
        if (hasAttempts) throw new BadRequestException("لا يمكن تغيير ورقة الامتحان بعد بدء المحاولات");
        if (clear && !replace && !"DRAFT".equals(e.getStatus()) && examQuestions.countByTenantIdAndExamId(e.getTenantId(), e.getId()) == 0)
            throw new BadRequestException("الامتحان منشور ومفيهوش أسئلة — ارفع ورقة بديلة بدل ما تشيلها");
        if (replace) {
            requireFileKey(req.pdfKey(), e.getTenantId(), "exams");
            uploadOwnership.requireOwned(actor, req.pdfKey(), e.getPdfKey());
        }
        e.setPdfKey(replace ? req.pdfKey() : null);
    }

    @Transactional
    public void delete(Long examId) {
        Long tenantId = TenantContext.require();
        Exam e = exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        if (studentExams.countByTenantIdAndExamId(tenantId, examId) > 0)
            throw new BadRequestException("لا يمكن حذف امتحان له محاولات؛ أغلقه بدلاً من ذلك");
        examQuestions.deleteAll(examQuestions.findByTenantIdAndExamIdOrderByPosition(tenantId, examId));
        exams.delete(e);
    }

    @Transactional
    public ExamDetail setStatus(Long examId, String status) {
        Long tenantId = TenantContext.require();
        Exam e = exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        if (!Set.of("PUBLISHED", "CLOSED").contains(status)) throw new BadRequestException("حالة غير صالحة");
        if ("DRAFT".equals(e.getStatus())) throw new BadRequestException("انشر الامتحان أولاً");
        if ("PUBLISHED".equals(status)) requireOpenWindow(e);
        // Closing hands in whoever is still solving, from their last saved answers: a closed exam may show its answers.
        else for (StudentExam running : lockRunning(tenantId, examId)) finish(e, running, new SubmitRequest(draftAnswers(running), null));
        e.setStatus(status);
        e.setUpdatedAt(Instant.now());
        exams.save(e);
        return get(examId);
    }

    private List<StudentExam> lockRunning(Long tenantId, Long examId) {
        return studentExams.findRunningForUpdate(tenantId, examId);
    }

    /** Publishing with the closing date behind us would look done and still open for nobody. */
    private static void requireOpenWindow(Exam e) {
        if (e.getEndAt() != null && !e.getEndAt().isAfter(Instant.now()))
            throw new BadRequestException("موعد إغلاق الامتحان عدّى — غيّر الموعد أو شيله الأول");
    }

    @Transactional
    public ExamDetail addQuestion(UserPrincipal actor, Long examId, AddQuestionRequest req) {
        Long tenantId = TenantContext.require();
        Exam exam = exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        if (!studentExams.findByTenantIdAndExamId(tenantId, examId).isEmpty()) throw new BadRequestException("لا يمكن تغيير الأسئلة بعد بدء محاولات الطلاب");
        if (req.pointsOverride() != null && (!Double.isFinite(req.pointsOverride()) || req.pointsOverride() <= 0)) throw new BadRequestException("درجة السؤال يجب أن تكون أكبر من صفر");
        Question q = questions.findByTenantIdAndId(tenantId, req.questionId())
                .orElseThrow(() -> NotFoundException.of("السؤال", req.questionId()));
        requireReadable(actor, q);
        if (!examQuestions.existsByTenantIdAndExamIdAndQuestionId(tenantId, examId, req.questionId())) {
            ExamQuestion eq = new ExamQuestion();
            eq.setTenantId(tenantId);
            eq.setExamId(examId);
            eq.setQuestionId(req.questionId());
            eq.setPosition((int) examQuestions.countByTenantIdAndExamId(tenantId, examId));
            eq.setPointsOverride(req.pointsOverride());
            examQuestions.save(eq);
            exam.setTotalPoints(exam.getTotalPoints() + (req.pointsOverride() != null ? req.pointsOverride() : q.getPoints()));
            exams.save(exam);
        }
        return get(examId);
    }

    @Transactional
    public ExamDetail removeQuestion(Long examId, Long questionId) {
        Long tenantId = TenantContext.require();
        exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        if (studentExams.countByTenantIdAndExamId(tenantId, examId) > 0) throw new BadRequestException("لا يمكن تغيير الأسئلة بعد بدء محاولات الطلاب");
        ExamQuestion eq = examQuestions.findByTenantIdAndExamIdAndQuestionId(tenantId, examId, questionId)
                .orElseThrow(() -> NotFoundException.of("السؤال", questionId));
        examQuestions.delete(eq);
        int pos = 0;
        for (ExamQuestion rest : examQuestions.findByTenantIdAndExamIdOrderByPosition(tenantId, examId)) { rest.setPosition(pos++); examQuestions.save(rest); }
        recomputeTotal(tenantId, examId);
        return get(examId);
    }

    @Transactional
    public ExamDetail setQuestionPoints(Long examId, Long questionId, Double pointsOverride) {
        Long tenantId = TenantContext.require();
        exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        if (studentExams.countByTenantIdAndExamId(tenantId, examId) > 0) throw new BadRequestException("لا يمكن تغيير الدرجات بعد بدء محاولات الطلاب");
        if (pointsOverride != null && (!Double.isFinite(pointsOverride) || pointsOverride <= 0 || pointsOverride > 10000)) throw new BadRequestException("درجة السؤال يجب أن تكون أكبر من صفر");
        ExamQuestion eq = examQuestions.findByTenantIdAndExamIdAndQuestionId(tenantId, examId, questionId)
                .orElseThrow(() -> NotFoundException.of("السؤال", questionId));
        eq.setPointsOverride(pointsOverride);
        examQuestions.save(eq);
        recomputeTotal(tenantId, examId);
        return get(examId);
    }

    @Transactional
    public ExamDetail reorder(Long examId, List<Long> questionIds) {
        Long tenantId = TenantContext.require();
        exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        if (studentExams.countByTenantIdAndExamId(tenantId, examId) > 0) throw new BadRequestException("لا يمكن تغيير الترتيب بعد بدء محاولات الطلاب");
        var current = examQuestions.findByTenantIdAndExamIdOrderByPosition(tenantId, examId);
        if (questionIds == null || new HashSet<>(questionIds).size() != current.size()
                || !new HashSet<>(questionIds).equals(current.stream().map(ExamQuestion::getQuestionId).collect(java.util.stream.Collectors.toSet())))
            throw new BadRequestException("قائمة الترتيب لا تطابق أسئلة الامتحان");
        for (ExamQuestion eq : current) { eq.setPosition(questionIds.indexOf(eq.getQuestionId())); examQuestions.save(eq); }
        return get(examId);
    }

    private void recomputeTotal(Long tenantId, Long examId) {
        Exam exam = exams.findByTenantIdAndId(tenantId, examId).orElseThrow();
        double total = 0;
        for (ExamQuestion eq : examQuestions.findByTenantIdAndExamIdOrderByPosition(tenantId, examId)) {
            Question q = questions.findByTenantIdAndId(tenantId, eq.getQuestionId()).orElse(null);
            if (q == null) continue;
            total += eq.getPointsOverride() != null ? eq.getPointsOverride() : q.getPoints();
        }
        exam.setTotalPoints(round1(total));
        exams.save(exam);
    }

    /** Auto-assemble an exam from the bank by difficulty mix (§10). */
    @Transactional
    public ExamDetail autoGenerate(UserPrincipal actor, AutoGenerateRequest req) {
        if (req.easy() < 0 || req.medium() < 0 || req.hard() < 0 || (long)req.easy()+req.medium()+req.hard() < 1
                || (long)req.easy()+req.medium()+req.hard() > 200) throw new BadRequestException("اختر من سؤال إلى 200 سؤال وبأعداد غير سالبة");
        Long examId;
        if (req.examId() == null) {
            examId = create(actor, new CreateExamRequest(req.courseId(), req.title(),
                    req.description() != null ? req.description() : "",
                    req.durationMinutes(), req.passPercent(), req.shuffleQuestions(), req.shuffleOptions(), req.fullscreen(), req.disableCopy(),
                    req.detectTabSwitch(), req.startAt(), req.endAt(), null, req.showResults(), req.showCorrectAnswers())).summary().id();
        } else {
            examId = req.examId();
            Long tenantId = TenantContext.require();
            Exam draft = exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
            if (!"DRAFT".equals(draft.getStatus())) throw new BadRequestException("الامتحان اتنشر — الأسئلة بتتغيّر من «تعديل»");
            update(actor, examId, new UpdateExamRequest(req.title(), req.description() != null ? req.description() : "",
                    req.durationMinutes(), req.passPercent(), req.shuffleQuestions(), req.shuffleOptions(), req.fullscreen(),
                    req.disableCopy(), req.detectTabSwitch(), req.startAt(), req.endAt(), req.showResults(), req.showCorrectAnswers(),
                    null, req.startAt() == null, req.endAt() == null, null, true, req.courseId()));
            examQuestions.deleteAllInBatch(examQuestions.findByTenantIdAndExamIdOrderByPosition(tenantId, examId));
        }
        pick(actor, req.subject(), "EASY", req.easy(), examId);
        pick(actor, req.subject(), "MEDIUM", req.medium(), examId);
        pick(actor, req.subject(), "HARD", req.hard(), examId);
        recomputeTotal(TenantContext.require(), examId);
        return get(examId);
    }

    private void pick(UserPrincipal actor, String subject, String difficulty, int count, Long examId) {
        if (count <= 0) return;
        Long tenantId = TenantContext.require();
        boolean teacher = sharesBank(actor);
        List<Question> pool = questions.search(tenantId, nn(subject), difficulty, null, null, null,
                teacher ? 1 : 0, teacher ? actor.getId() : -1L, teacher ? mySubjects(tenantId, actor.getId()) : NO_SUBJECTS,
                PageRequest.of(0, 500)).getContent();
        pool = new ArrayList<>(pool);
        Collections.shuffle(pool);
        if (pool.size() < count) {
            String level = switch (String.valueOf(difficulty)) { case "EASY" -> "السهلة"; case "MEDIUM" -> "المتوسطة"; case "HARD" -> "الصعبة"; default -> String.valueOf(difficulty); };
            throw new BadRequestException("طلبت " + count + " من الأسئلة " + level + " والبنك فيه " + pool.size() + " بس. قلّل العدد من خطوة «الأسئلة» أو ضيف أسئلة في «بنك الأسئلة».");
        }
        int position = (int) examQuestions.countByTenantIdAndExamId(tenantId, examId);
        for (Question q : pool.subList(0, count)) {
            ExamQuestion eq = new ExamQuestion();
            eq.setTenantId(tenantId);
            eq.setExamId(examId);
            eq.setQuestionId(q.getId());
            eq.setPosition(position++);
            examQuestions.save(eq);
        }
    }

    @Transactional
    public void publish(Long examId) {
        Long tenantId = TenantContext.require();
        Exam exam = exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        if (exam.getPdfKey() == null && examQuestions.countByTenantIdAndExamId(tenantId, examId) == 0)
            throw new BadRequestException("أضف سؤالاً واحداً على الأقل قبل النشر");
        requireOpenWindow(exam);
        exam.setStatus("PUBLISHED");
        exam.setUpdatedAt(Instant.now());
        exams.save(exam);
    }

    // ================= Student catalogue =================

    private String window(Exam e, Instant now) {
        if ("CLOSED".equals(e.getStatus())) return "CLOSED";
        if (e.getStartAt() != null && now.isBefore(e.getStartAt())) return "UPCOMING";
        if (e.getEndAt() != null && now.isAfter(e.getEndAt())) return "CLOSED";
        return "OPEN";
    }

    private boolean canReview(Exam e, StudentExam attempt, Instant now) {
        if (attempt == null || "IN_PROGRESS".equals(attempt.getStatus()) || "NOT_STARTED".equals(attempt.getStatus())) return false;
        return switch (e.getShowResults()) {
            case "AFTER_SUBMIT" -> true;
            case "AFTER_CLOSE" -> "CLOSED".equals(window(e, now));
            default -> false;
        };
    }

    /** Every published exam of the student's courses — upcoming, open and closed — with their own attempt. */
    public List<StudentExamCard> catalogue(Long studentId) {
        Long tenantId = TenantContext.require();
        Set<Long> enrolled = enrollments.findByTenantIdAndStudentId(tenantId, studentId).stream()
                .filter(en -> Set.of("ACTIVE", "COMPLETED").contains(en.getStatus()))
                .map(en -> en.getCourseId()).collect(java.util.stream.Collectors.toSet());
        Instant now = Instant.now();
        Map<Long, StudentExam> attempts = attemptsOf(tenantId, studentId);
        Map<Long, String> titles = courseTitles(tenantId, enrolled);
        List<Exam> visible = exams.findByTenantIdAndCourseIdIn(tenantId, enrolled).stream()
                .filter(e -> VISIBLE_TO_STUDENTS.contains(e.getStatus())).toList();
        Map<Long, Long> questionCounts = questionCounts(tenantId, visible);
        List<StudentExamCard> cards = new ArrayList<>();
        for (Exam e : visible) {
            StudentExam a = attempts.get(e.getId());
            boolean marked = isMarked(a);
            Double pct = marked ? percent(a) : null;
            cards.add(new StudentExamCard(e.getId(), e.getCourseId(), titles.getOrDefault(e.getCourseId(), "—"), e.getTitle(), e.getDescription(),
                    e.getDurationMinutes(), e.getTotalPoints(), e.getPassPercent(), questionCounts.getOrDefault(e.getId(), 0L),
                    e.getPdfKey(), e.getStartAt(), e.getEndAt(), window(e, now), a == null ? "NOT_STARTED" : a.getStatus(),
                    marked ? a.getScore() : null, marked ? a.getMaxScore() : null, pct, pct == null ? null : pct >= e.getPassPercent(),
                    a == null ? null : a.getStartedAt(), a == null ? null : a.getSubmittedAt(), a != null && a.isNeedsManualGrade(),
                    canReview(e, a, now), e.isFullscreen(), e.isDetectTabSwitch(), e.isDisableCopy(), a == null ? null : a.getId(), now));
        }
        cards.sort(Comparator.comparing((StudentExamCard c) -> switch (c.window()) { case "OPEN" -> 0; case "UPCOMING" -> 1; default -> 2; })
                .thenComparing(c -> c.startAt() == null ? Instant.EPOCH : c.startAt(), Comparator.reverseOrder()));
        return cards;
    }

    // ================= Taking an exam =================

    @Transactional
    public AttemptView startAttempt(Long examId, Long studentId) {
        Long tenantId = TenantContext.require();
        Exam exam = exams.findByTenantIdAndId(tenantId, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        Instant now = Instant.now();
        if (!"PUBLISHED".equals(exam.getStatus())) throw new BadRequestException("CLOSED".equals(exam.getStatus()) ? "أُغلق هذا الامتحان" : "الامتحان غير منشور");
        if (exam.getStartAt() != null && now.isBefore(exam.getStartAt())) throw new BadRequestException("لم يبدأ موعد الامتحان بعد");
        if (exam.getEndAt() != null && now.isAfter(exam.getEndAt())) throw new BadRequestException("انتهى موعد الامتحان");
        if (exam.getPdfKey() != null && examQuestions.countByTenantIdAndExamId(tenantId, examId) == 0) throw new BadRequestException("هذا الامتحان ورقي؛ حمّل الملف من بطاقة الامتحان");
        if (exam.getCourseId() == null || enrollments.findByTenantIdAndStudentIdAndCourseId(tenantId, studentId, exam.getCourseId())
                .filter(e -> Set.of("ACTIVE", "COMPLETED").contains(e.getStatus())).isEmpty()) {
            throw new ForbiddenException("الطالب غير مسجل في كورس الامتحان");
        }
        StudentExam attempt = studentExams.findByTenantIdAndExamIdAndStudentId(tenantId, examId, studentId)
                .orElseGet(() -> {
                    StudentExam se = new StudentExam();
                    se.setTenantId(tenantId);
                    se.setExamId(examId);
                    se.setStudentId(studentId);
                    List<Long> order = new ArrayList<>(
                            examQuestions.findByTenantIdAndExamIdOrderByPosition(tenantId, examId).stream()
                                    .map(ExamQuestion::getQuestionId).toList());
                    if (exam.isShuffleQuestions()) Collections.shuffle(order);
                    se.setQuestionOrder(Json.write(order));
                    se.setStatus("IN_PROGRESS");
                    se.setStartedAt(java.time.Instant.now());
                    se.setMaxScore(exam.getTotalPoints());
                    return studentExams.save(se);
                });
        if ("GRADED".equals(attempt.getStatus()) || "SUBMITTED".equals(attempt.getStatus())) {
            throw new BadRequestException("لقد قمت بتسليم هذا الامتحان بالفعل");
        }
        return buildAttemptView(exam, attempt);
    }

    /** An exam's questions, their choices and their marks, read once for a whole attempt (or for everyone's). */
    private record Sheet(Map<Long, Question> questions, Map<Long, List<QuestionOption>> options, Map<Long, Double> overrides) {
        List<QuestionOption> optionsOf(Long questionId) { return options.getOrDefault(questionId, List.of()); }
        double pointsOf(Question q) { return overrides.getOrDefault(q.getId(), q.getPoints()); }
    }

    private Sheet sheet(Exam exam, Collection<Long> questionIds) {
        return new Sheet(questionsById(exam.getTenantId(), questionIds), optionsByQuestion(exam.getTenantId(), questionIds), pointsMap(exam));
    }

    private Map<Long, Question> questionsById(Long tenantId, Collection<Long> ids) {
        Map<Long, Question> byId = new HashMap<>();
        if (!ids.isEmpty()) questions.findByTenantIdAndIdIn(tenantId, ids).forEach(q -> byId.put(q.getId(), q));
        return byId;
    }

    private Map<Long, List<QuestionOption>> optionsByQuestion(Long tenantId, Collection<Long> ids) {
        Map<Long, List<QuestionOption>> byQuestion = new HashMap<>();
        if (!ids.isEmpty()) for (QuestionOption o : options.findByTenantIdAndQuestionIdInOrderByPosition(tenantId, ids))
            byQuestion.computeIfAbsent(o.getQuestionId(), k -> new ArrayList<>()).add(o);
        return byQuestion;
    }

    private AttemptView buildAttemptView(Exam exam, StudentExam attempt) {
        List<Long> order = Json.readLongList(attempt.getQuestionOrder());
        Sheet sheet = sheet(exam, order);
        List<TakeQuestion> tqs = new ArrayList<>();
        for (Long qid : order) {
            Question q = sheet.questions().get(qid);
            if (q == null) continue;
            List<TakeOption> opts = new ArrayList<>();
            if (AnswerGrader.usesOptions(q.getType())) {
                var ol = new ArrayList<>(sheet.optionsOf(qid));
                // Seeded by the attempt: a student who reloads the page finds every choice where it was.
                if (exam.isShuffleOptions() && !"TRUE_FALSE".equals(q.getType())) Collections.shuffle(ol, new Random(attempt.getId() * 31 + qid));
                for (var o : ol) opts.add(new TakeOption(o.getId(), o.getText()));
            }
            tqs.add(new TakeQuestion(qid, q.getType(), q.getStem(), sheet.pointsOf(q), opts, q.getImageKey()));
        }
        return new AttemptView(attempt.getId(), exam.getId(), exam.getTitle(), exam.getDurationMinutes(),
                attempt.getStatus(), exam.isFullscreen(), exam.isDisableCopy(), exam.isDetectTabSwitch(),
                attempt.getStartedAt(), tqs, expiresAt(exam, attempt), Instant.now(), draftAnswers(attempt), attempt.getDraftSavedAt(),
                exam.getDescription());
    }

    private Instant expiresAt(Exam exam, StudentExam attempt) {
        Instant limit = attempt.getStartedAt().plus(exam.getDurationMinutes(), ChronoUnit.MINUTES);
        return exam.getEndAt() != null && exam.getEndAt().isBefore(limit) ? exam.getEndAt() : limit;
    }

    /** The clock ran out, or the teacher closed the exam: what was saved by now is all that counts. */
    boolean isOver(Exam exam, StudentExam attempt, Instant now) {
        return "CLOSED".equals(exam.getStatus()) || !now.isBefore(expiresAt(exam, attempt));
    }

    private List<SubmitAnswer> draftAnswers(StudentExam attempt) {
        return attempt.getDraftAnswers() == null ? List.of() : Json.read(attempt.getDraftAnswers(),
                new com.fasterxml.jackson.core.type.TypeReference<List<SubmitAnswer>>() {});
    }

    private List<IntegrityEvent> integrityEvents(StudentExam attempt) {
        return attempt.getIntegrityEvents() == null ? List.of() : Json.read(attempt.getIntegrityEvents(),
                new com.fasterxml.jackson.core.type.TypeReference<List<IntegrityEvent>>() {});
    }

    /** Merges client-reported events into the attempt, ignoring unknown types and duplicates, capped. */
    private void mergeEvents(StudentExam attempt, List<IntegrityEvent> incoming) {
        if (incoming == null || incoming.isEmpty()) return;
        List<IntegrityEvent> merged = new ArrayList<>(integrityEvents(attempt));
        Set<String> seen = new HashSet<>();
        for (IntegrityEvent e : merged) seen.add(e.type() + "@" + e.at());
        for (IntegrityEvent e : incoming) {
            if (e == null || e.type() == null || e.at() == null || !EVENT_TYPES.contains(e.type())) continue;
            if (merged.size() >= MAX_EVENTS) break;
            if (seen.add(e.type() + "@" + e.at())) merged.add(e);
        }
        merged.sort(Comparator.comparing(IntegrityEvent::at));
        attempt.setIntegrityEvents(Json.write(merged));
        attempt.setFullscreenExits((int) merged.stream().filter(e -> "FULLSCREEN_EXIT".equals(e.type())).count());
    }

    private static void validateAnswers(StudentExam attempt, SubmitRequest req, Sheet sheet) {
        Set<Long> allowed = new HashSet<>(Json.readLongList(attempt.getQuestionOrder()));
        Set<Long> seen = new HashSet<>();
        if (req.answers() == null) return;
        if (req.answers().size() > allowed.size()) throw new BadRequestException("عدد إجابات غير صالح");
        for (SubmitAnswer a : req.answers()) {
            if (a == null || !allowed.contains(a.questionId()) || !seen.add(a.questionId()))
                throw new BadRequestException("الإجابة لا تنتمي لهذه المحاولة أو مكررة");
            if (a.answerText() != null && a.answerText().length() > 20000) throw new BadRequestException("الإجابة طويلة جداً");
            if (a.selectedOptions() != null && !a.selectedOptions().isEmpty()) {
                Set<Long> valid = sheet.optionsOf(a.questionId()).stream().map(QuestionOption::getId).collect(java.util.stream.Collectors.toSet());
                Question q = sheet.questions().get(a.questionId());
                if (q == null || !valid.containsAll(a.selectedOptions()) || new HashSet<>(a.selectedOptions()).size() != a.selectedOptions().size()
                        || (!"MULTI_SELECT".equals(q.getType()) && a.selectedOptions().size() > 1))
                    throw new BadRequestException("اختيارات غير صالحة للسؤال");
            }
        }
    }

    @Transactional
    public DraftView saveDraft(Long id, Long studentId, SubmitRequest req) {
        StudentExam a = studentExams.findForUpdate(TenantContext.require(), id)
                .orElseThrow(() -> NotFoundException.of("المحاولة", id));
        if (!a.getStudentId().equals(studentId)) throw new ForbiddenException("محاولة غير متاحة");
        Exam exam = exams.findByTenantIdAndId(a.getTenantId(), a.getExamId()).orElseThrow();
        if (!"IN_PROGRESS".equals(a.getStatus()) || isOver(exam, a, Instant.now()))
            throw new BadRequestException("انتهى وقت تعديل الإجابات");
        validateAnswers(a, req, sheet(exam, Json.readLongList(a.getQuestionOrder())));
        a.setDraftAnswers(Json.write(req.answers() == null ? List.of() : req.answers()));
        a.setDraftSavedAt(Instant.now());
        a.setTabSwitches(Math.max(a.getTabSwitches(), Math.min(10000, Math.max(0, req.tabSwitches() == null ? 0 : req.tabSwitches()))));
        mergeEvents(a, req.events());
        studentExams.save(a);
        return new DraftView(a.getDraftSavedAt(), expiresAt(exam, a));
    }

    public List<ReviewAnswer> reviewAnswers(Long id) {
        Long tenant = TenantContext.require();
        StudentExam a = studentExams.findByTenantIdAndId(tenant, id).orElseThrow(() -> NotFoundException.of("المحاولة", id));
        if ("IN_PROGRESS".equals(a.getStatus())) throw new BadRequestException("لم يسلم الطالب بعد");
        Exam exam = exams.findByTenantIdAndId(tenant, a.getExamId()).orElseThrow();
        List<Long> order = Json.readLongList(a.getQuestionOrder());
        Sheet sheet = sheet(exam, order);
        Map<Long, StudentAnswer> byQ = answersOf(a);
        List<ReviewAnswer> out = new ArrayList<>();
        for (Long qid : order) {
            StudentAnswer sa = byQ.get(qid);
            Question q = sheet.questions().get(qid);
            if (q == null || sa == null) continue;
            List<Long> selected = Json.readLongList(sa.getSelectedOptions());
            var labels = sheet.optionsOf(qid).stream().filter(o -> selected.contains(o.getId())).map(QuestionOption::getText).toList();
            out.add(new ReviewAnswer(q.getId(), q.getStem(), q.getType(), sa.getAnswerText(), labels,
                    sheet.pointsOf(q), sa.getAwardedPoints(), sa.getCorrect(), sa.getFeedback()));
        }
        return out;
    }

    public IntegrityReport integrity(Long id) {
        Long tenant = TenantContext.require();
        StudentExam a = studentExams.findByTenantIdAndId(tenant, id).orElseThrow(() -> NotFoundException.of("المحاولة", id));
        String name = students.findByTenantIdAndId(tenant, a.getStudentId()).map(s -> s.getFullName()).orElse("طالب");
        Long duration = a.getStartedAt() == null ? null
                : ChronoUnit.SECONDS.between(a.getStartedAt(), a.getSubmittedAt() != null ? a.getSubmittedAt() : Instant.now());
        return new IntegrityReport(a.getId(), name, a.getStartedAt(), a.getSubmittedAt(), duration, a.getTabSwitches(),
                a.getFullscreenExits(), integrityEvents(a));
    }

    /** The student's own answer review, gated by the exam's review policy (Moodle "review options"). */
    public StudentReview studentReview(Long examId, Long studentId) {
        Long tenant = TenantContext.require();
        Exam exam = exams.findByTenantIdAndId(tenant, examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
        StudentExam a = studentExams.findByTenantIdAndExamIdAndStudentId(tenant, examId, studentId)
                .orElseThrow(() -> new BadRequestException("لم تبدأ هذا الامتحان بعد"));
        if ("IN_PROGRESS".equals(a.getStatus())) throw new BadRequestException("سلّم الامتحان أولاً");
        if (!canReview(exam, a, Instant.now()))
            throw new ForbiddenException("AFTER_CLOSE".equals(exam.getShowResults()) ? "تظهر مراجعة الإجابات بعد إغلاق الامتحان لكل الطلاب" : "المدرس لم يتح مراجعة الإجابات لهذا الامتحان");
        boolean showKey = exam.isShowCorrectAnswers();
        List<Long> order = Json.readLongList(a.getQuestionOrder());
        Sheet sheet = sheet(exam, order);
        Map<Long, StudentAnswer> byQ = answersOf(a);
        List<StudentReviewAnswer> answers = new ArrayList<>();
        for (Long qid : order) {
            Question q = sheet.questions().get(qid);
            StudentAnswer sa = byQ.get(qid);
            if (q == null) continue;
            List<Long> selected = sa == null ? List.of() : Json.readLongList(sa.getSelectedOptions());
            List<ReviewOption> opts = sheet.optionsOf(qid).stream()
                    .map(o -> new ReviewOption(o.getId(), o.getText(), showKey ? o.isCorrect() : null, selected.contains(o.getId()))).toList();
            answers.add(new StudentReviewAnswer(qid, q.getStem(), q.getType(), sheet.pointsOf(q),
                    sa == null ? 0 : sa.getAwardedPoints(), sa == null ? Boolean.FALSE : sa.getCorrect(),
                    sa == null ? null : sa.getAnswerText(), opts,
                    showKey && !AnswerGrader.usesOptions(q.getType()) ? q.getCorrectAnswer() : null,
                    showKey ? q.getExplanation() : null, sa == null ? null : sa.getFeedback(), q.getImageKey()));
        }
        boolean marked = isMarked(a);
        return new StudentReview(examId, exam.getTitle(), marked ? a.getScore() : null, a.getMaxScore(), marked ? percent(a) : null,
                marked ? percent(a) >= exam.getPassPercent() : null, a.isNeedsManualGrade(), showKey, a.getSubmittedAt(), answers);
    }

    private Map<Long, StudentAnswer> answersOf(StudentExam attempt) {
        Map<Long, StudentAnswer> byQuestion = new HashMap<>();
        for (StudentAnswer a : studentAnswers.findByTenantIdAndStudentExamId(attempt.getTenantId(), attempt.getId())) byQuestion.put(a.getQuestionId(), a);
        return byQuestion;
    }

    @Transactional
    public AttemptResult submit(Long studentExamId, Long studentId, SubmitRequest req) {
        Long tenantId = TenantContext.require();
        StudentExam attempt = studentExams.findForUpdate(tenantId, studentExamId)
                .orElseThrow(() -> NotFoundException.of("المحاولة", studentExamId));
        if (!attempt.getStudentId().equals(studentId)) {
            throw new ForbiddenException("لا يمكن تسليم محاولة طالب آخر");
        }
        Exam exam = exams.findByTenantIdAndId(tenantId, attempt.getExamId()).orElseThrow();
        if ("IN_PROGRESS".equals(attempt.getStatus())) {
            mergeEvents(attempt, req.events());
            // Late finalization uses only the last server-accepted draft, never late answers.
            finish(exam, attempt, isOver(exam, attempt, Instant.now()) ? new SubmitRequest(draftAnswers(attempt), attempt.getTabSwitches()) : req);
        }
        return resultFor(exam, attempt);
    }

    /** What the student may read right after handing in. How each answer did stays on the server until the exam's review
     *  policy allows it, and a score still waiting for an essay is not a score yet. */
    private AttemptResult resultFor(Exam exam, StudentExam attempt) {
        boolean review = canReview(exam, attempt, Instant.now());
        List<QuestionResult> perQuestion = List.of();
        if (review) {
            Map<Long, StudentAnswer> answers = answersOf(attempt);
            Sheet sheet = sheet(exam, answers.keySet());
            perQuestion = answers.values().stream().filter(a -> sheet.questions().containsKey(a.getQuestionId()))
                    .map(a -> new QuestionResult(a.getQuestionId(), a.getCorrect(), a.getAwardedPoints(),
                            sheet.pointsOf(sheet.questions().get(a.getQuestionId())))).toList();
        }
        boolean marked = isMarked(attempt);
        return new AttemptResult(marked ? attempt.getScore() : null, attempt.getMaxScore(), marked ? percent(attempt) : null,
                marked ? percent(attempt) >= exam.getPassPercent() : null, attempt.isNeedsManualGrade(), attempt.getTabSwitches(),
                perQuestion, review);
    }

    /** Marks an attempt and ends it. The caller holds the attempt's lock and has decided which answers count. */
    private void finish(Exam exam, StudentExam attempt, SubmitRequest req) {
        Long tenantId = exam.getTenantId();
        List<Long> order = Json.readLongList(attempt.getQuestionOrder());
        Sheet sheet = sheet(exam, order);
        validateAnswers(attempt, req, sheet);
        if (req.tabSwitches() != null && (req.tabSwitches() < 0 || req.tabSwitches() > 10000)) {
            throw new BadRequestException("عدد مرات مغادرة صفحة الامتحان غير صالح");
        }
        double total = 0;
        double maxTotal = 0;
        boolean needsManual = false;
        Map<Long, SubmitAnswer> byQ = new HashMap<>();
        if (req.answers() != null) for (SubmitAnswer a : req.answers()) byQ.put(a.questionId(), a);

        List<StudentAnswer> rows = new ArrayList<>();
        for (Long qid : order) {
            Question q = sheet.questions().get(qid);
            if (q == null) continue;
            double points = sheet.pointsOf(q);
            maxTotal += points;
            SubmitAnswer ans = byQ.get(qid);
            Boolean correct = ans == null ? Boolean.FALSE : AnswerGrader.isCorrect(q.getType(), q.getCorrectAnswer(),
                    sheet.optionsOf(qid).stream().filter(QuestionOption::isCorrect).map(QuestionOption::getId).toList(),
                    ans.answerText(), ans.selectedOptions());
            double awarded = Boolean.TRUE.equals(correct) ? points : 0;
            total += awarded;
            if (correct == null) needsManual = true;

            StudentAnswer sa = new StudentAnswer();
            sa.setTenantId(tenantId);
            sa.setStudentExamId(attempt.getId());
            sa.setQuestionId(qid);
            sa.setAnswerText(ans == null ? null : ans.answerText());
            sa.setSelectedOptions(ans == null || ans.selectedOptions() == null ? null : Json.write(ans.selectedOptions()));
            sa.setCorrect(correct);
            sa.setAwardedPoints(awarded);
            rows.add(sa);
        }
        studentAnswers.saveAll(rows);

        attempt.setScore(round1(total));
        // Authoritative max = sum of points for the questions this student actually saw, so a
        // mid-attempt exam edit can't desync the stored score from the reported percentage.
        attempt.setMaxScore(round1(maxTotal));
        attempt.setTabSwitches(Math.max(attempt.getTabSwitches(), req.tabSwitches() != null ? req.tabSwitches() : 0));
        attempt.setNeedsManualGrade(needsManual);
        attempt.setStatus(needsManual ? "SUBMITTED" : "GRADED");
        attempt.setSubmittedAt(Instant.now());
        studentExams.save(attempt);
        if (!needsManual) publishResult(exam, attempt);
    }

    @Transactional
    public void manualGrade(Long studentExamId, ManualGradeRequest req) {
        Long tenantId = TenantContext.require();
        StudentExam attempt = studentExams.findForUpdate(tenantId, studentExamId)
                .orElseThrow(() -> NotFoundException.of("المحاولة", studentExamId));
        if ("IN_PROGRESS".equals(attempt.getStatus())) throw new BadRequestException("لم يسلم الطالب بعد");
        Exam exam = exams.findByTenantIdAndId(tenantId, attempt.getExamId()).orElseThrow();
        Map<Long, StudentAnswer> answers = answersOf(attempt);
        StudentAnswer sa = Optional.ofNullable(answers.get(req.questionId()))
                .orElseThrow(() -> NotFoundException.of("الإجابة", req.questionId()));
        double maxPoints = pointsMap(exam).getOrDefault(req.questionId(),
                questions.findByTenantIdAndId(tenantId, req.questionId()).orElseThrow().getPoints());
        if (!Double.isFinite(req.points()) || req.points() < 0 || req.points() > maxPoints) throw new BadRequestException("الدرجة خارج النطاق المسموح");
        if (req.feedback() != null && req.feedback().length() > 5000) throw new BadRequestException("الملاحظة أطول من الحد المسموح");
        sa.setAwardedPoints(req.points());
        sa.setCorrect(req.points() > 0);
        sa.setFeedback(nn(req.feedback()));
        studentAnswers.save(sa);

        boolean wasMarked = isMarked(attempt);
        // The column is a 4-byte float: 11.3 may come back as 11.3000002.
        double before = round1(attempt.getScore());
        boolean pending = answers.values().stream().anyMatch(a -> a.getCorrect() == null);
        attempt.setScore(round1(answers.values().stream().mapToDouble(StudentAnswer::getAwardedPoints).sum()));
        attempt.setNeedsManualGrade(pending);
        attempt.setStatus(pending ? "SUBMITTED" : "GRADED");
        studentExams.save(attempt);
        // Nothing leaves this exam until its last essay is marked. After that a changed mark only corrects the grade.
        if (pending) return;
        if (!wasMarked) {
            publishResult(exam, attempt);
            tellStudentItIsMarked(exam, attempt);
        } else if (before != attempt.getScore()) {
            events.publishEvent(new DomainEvents.ScoreCorrected(scoreOf(exam, attempt)));
        }
    }

    private void tellStudentItIsMarked(Exam exam, StudentExam attempt) {
        Long tenantId = exam.getTenantId();
        students.findByTenantIdAndId(tenantId, attempt.getStudentId()).map(st -> st.getUserId())
                .ifPresent(userId -> notifications.notify(tenantId, new com.manarah.notification.NotificationDtos.NotifyCommand(userId, null,
                        "نتيجة " + exam.getTitle() + " اكتملت",
                        "المدرس صحّح الأسئلة المقالية. درجتك النهائية " + fmtScore(attempt.getScore()) + " من " + fmtScore(attempt.getMaxScore()) + ".",
                        "EXAM", "Exam", exam.getId(), java.util.List.of("IN_APP"))));
    }

    private static String fmtScore(double v) {
        return v == Math.floor(v) ? String.valueOf((long) v) : String.valueOf(v);
    }

    /** Student catalog contains metadata only, never questions or answer keys. */
    public List<ExamSummary> availableForStudent(Long studentId) {
        Long tenantId = TenantContext.require();
        Set<Long> enrolled = enrollments.findByTenantIdAndStudentId(tenantId, studentId).stream()
                .filter(e -> Set.of("ACTIVE", "COMPLETED").contains(e.getStatus()))
                .map(e -> e.getCourseId()).collect(java.util.stream.Collectors.toSet());
        Instant now = Instant.now();
        return exams.findByTenantId(tenantId).stream()
                .filter(e -> "PUBLISHED".equals(e.getStatus()))
                .filter(e -> e.getCourseId() != null && enrolled.contains(e.getCourseId()))
                .filter(e -> e.getStartAt() == null || !now.isBefore(e.getStartAt()))
                .filter(e -> e.getEndAt() == null || !now.isAfter(e.getEndAt()))
                .collect(java.util.stream.Collectors.collectingAndThen(java.util.stream.Collectors.toList(), open -> toExamSummaries(tenantId, open)));
    }

    public Exam requireExam(Long examId) {
        return exams.findByTenantIdAndId(TenantContext.require(), examId).orElseThrow(() -> NotFoundException.of("الامتحان", examId));
    }

    public Long courseIdForAttempt(Long studentExamId) {
        Long tenantId = TenantContext.require();
        StudentExam attempt = studentExams.findByTenantIdAndId(tenantId, studentExamId)
                .orElseThrow(() -> NotFoundException.of("المحاولة", studentExamId));
        return exams.findByTenantIdAndId(tenantId, attempt.getExamId())
                .orElseThrow(() -> NotFoundException.of("الامتحان", attempt.getExamId())).getCourseId();
    }

    /** The result is final: gradebook, points, timeline and alerts hear about it, once per attempt. */
    private void publishResult(Exam exam, StudentExam attempt) {
        DomainEvents.ScoreRecorded score = scoreOf(exam, attempt);
        // Attempts handed in before essays held the result back were already announced with a partial score.
        boolean announced = gradeItems.findByTenantIdAndSourceTypeAndSourceIdAndStudentId(
                exam.getTenantId(), "EXAM", exam.getId(), attempt.getStudentId()).isPresent();
        if (announced) { events.publishEvent(new DomainEvents.ScoreCorrected(score)); return; }
        events.publishEvent(new DomainEvents.ExamSubmitted(exam.getTenantId(), attempt.getStudentId(), exam.getId(),
                exam.getTitle(), attempt.getScore(), attempt.getMaxScore()));
        // ScoreRecorded drives the gradebook + metrics + risk chain (ScoreListener), in that order.
        events.publishEvent(score);
    }

    private static DomainEvents.ScoreRecorded scoreOf(Exam exam, StudentExam attempt) {
        return new DomainEvents.ScoreRecorded(exam.getTenantId(), attempt.getStudentId(), exam.getCourseId(),
                exam.getTitle(), "EXAM", attempt.getScore(), attempt.getMaxScore(), "EXAM", exam.getId());
    }

    /** Single-query map of question id -> points override (only questions that override); callers
     *  fall back to the question's own points via getOrDefault. Avoids the previous O(n²) lookup. */
    private Map<Long, Double> pointsMap(Exam exam) {
        Map<Long, Double> map = new HashMap<>();
        for (ExamQuestion eq : examQuestions.findByTenantIdAndExamIdOrderByPosition(exam.getTenantId(), exam.getId())) {
            if (eq.getPointsOverride() != null) {
                map.put(eq.getQuestionId(), eq.getPointsOverride());
            }
        }
        return map;
    }

    private ExamSummary toExamSummary(Exam e) {
        return toExamSummaries(e.getTenantId(), List.of(e)).getFirst();
    }

    /** One query each for titles, question counts and attempts, however many exams are listed. */
    private List<ExamSummary> toExamSummaries(Long tenantId, List<Exam> list) {
        if (list.isEmpty()) return List.of();
        Map<Long, String> titles = courseTitles(tenantId, list.stream().map(Exam::getCourseId).filter(Objects::nonNull).distinct().toList());
        Map<Long, Long> questionCounts = questionCounts(tenantId, list);
        Map<Long, StudentExamRepository.ExamCounts> attempts = new HashMap<>();
        studentExams.countsByExam(tenantId, list.stream().map(Exam::getId).toList()).forEach(c -> attempts.put(c.getExamId(), c));
        return list.stream().map(e -> {
            var c = attempts.get(e.getId());
            return new ExamSummary(e.getId(), e.getCourseId(), titles.get(e.getCourseId()), e.getTitle(), e.getDurationMinutes(),
                    e.getTotalPoints(), e.getPassPercent(), e.getStatus(), questionCounts.getOrDefault(e.getId(), 0L), e.getPdfKey(),
                    e.getStartAt(), e.getEndAt(), c == null ? 0 : c.getAttempts(), c == null ? 0 : c.getPendingManual(),
                    e.getShowResults(), c == null ? 0 : c.getRunning());
        }).toList();
    }

    private Map<Long, Long> questionCounts(Long tenantId, List<Exam> list) {
        Map<Long, Long> counts = new HashMap<>();
        if (!list.isEmpty()) examQuestions.countByExam(tenantId, list.stream().map(Exam::getId).toList()).forEach(c -> counts.put(c.getId(), c.getTotal()));
        return counts;
    }

    private QuestionView toQuestionView(UserPrincipal actor, Question q) {
        return toQuestionViews(q.getTenantId(), List.of(q), x -> !sharesBank(actor) || actor.getId().equals(x.getCreatedBy())).getFirst();
    }

    /** The staff view, answer key included. */
    private List<QuestionView> toQuestionViews(Long tenantId, List<Question> list, java.util.function.Predicate<Question> editable) {
        if (list.isEmpty()) return List.of();
        List<Long> ids = list.stream().map(Question::getId).toList();
        Map<Long, List<QuestionOption>> opts = optionsByQuestion(tenantId, ids);
        Map<Long, Long> used = new HashMap<>();
        examQuestions.countByQuestion(tenantId, ids).forEach(c -> used.put(c.getId(), c.getTotal()));
        return list.stream().map(q -> new QuestionView(q.getId(), q.getSubject(), q.getChapter(), q.getLesson(), q.getDifficulty(),
                q.getType(), q.getStem(), q.getPoints(), q.getCorrectAnswer(), q.getLearningObjective(), q.getTags(),
                opts.getOrDefault(q.getId(), List.of()).stream().map(o -> new OptionView(o.getId(), o.getText(), o.isCorrect(), o.getPosition())).toList(),
                q.getExplanation(), used.getOrDefault(q.getId(), 0L), q.getImageKey(), editable.test(q))).toList();
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private static String nn(String s) {
        return (s == null || s.isBlank()) ? null : s;
    }

    private static void requireFileKey(String key, Long tenantId, String folder) {
        if (key == null || key.isBlank()) return;
        if (!key.startsWith("t" + tenantId + "/" + folder + "/") || key.contains("..")) {
            throw new BadRequestException("ملف غير صالح");
        }
    }
}
