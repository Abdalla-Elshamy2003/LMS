package com.manarah.course;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manarah.course.repo.*;
import com.manarah.enrollment.repo.EnrollmentRepository;
import com.manarah.exam.ExamExpiryJob;
import com.manarah.exam.repo.StudentExamRepository;
import com.manarah.gamification.repo.PointEventRepository;
import com.manarah.gradebook.repo.GradeItemRepository;
import com.manarah.homework.repo.AssignmentRepository;
import com.manarah.identity.repo.UserRepository;
import com.manarah.notification.repo.NotificationRepository;
import com.manarah.student.repo.StudentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** What leaves an exam, a homework, a lesson question and a course topic, when, and to whom. */
@SpringBootTest(properties={"manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=", "manarah.demo.seed-enabled=true", "manarah.demo.password=manarah123", "manarah.exams.expiry-interval-ms=3600000", "manarah.lessons.release-interval-ms=3600000"})
@AutoConfigureMockMvc
class ExamResultRulesTest {
    private static final String RUN="exam-results-"+UUID.randomUUID();
    @DynamicPropertySource static void config(DynamicPropertyRegistry p) {
        com.manarah.TestDatabase.register(p, RUN);
        p.add("manarah.storage.root",()->Path.of("target",RUN+"-files").toAbsolutePath().toString());
    }
    @Autowired MockMvc mvc; @Autowired ObjectMapper json; @Autowired UserRepository users; @Autowired StudentRepository students;
    @Autowired EnrollmentRepository enrollments; @Autowired StudentExamRepository attempts; @Autowired GradeItemRepository grades;
    @Autowired PointEventRepository points; @Autowired AssignmentRepository assignments; @Autowired ExamExpiryJob expiry;
    @Autowired LessonRepository lessons; @Autowired LessonReleaseJob releases; @Autowired CourseRepository courses;
    @Autowired NotificationRepository notifications;
    String admin, student; long tenant, studentId, course;

    @BeforeEach void signIn() throws Exception {
        admin=login("admin@manarah.io"); student=login("student@manarah.io");
        var u=users.findByEmailIgnoreCase("student@manarah.io").orElseThrow(); tenant=u.getTenantId();
        studentId=students.findByTenantIdAndUserId(tenant,u.getId()).orElseThrow().getId();
        course=enrollments.findByTenantIdAndStudentId(tenant,studentId).stream().filter(e->EnrollmentRepository.STUDYING.contains(e.getStatus())).findFirst().orElseThrow().getCourseId();
    }
    /** One sign-in per account: the login limiter counts across every test class of a run. */
    private static final Map<String,String> TOKENS=new HashMap<>();
    String login(String email) throws Exception { if(!TOKENS.containsKey(email)) TOKENS.put(email,signIn(email)); return TOKENS.get(email); }
    String signIn(String email) throws Exception { return send(post("/api/auth/login"),null,Map.of("email",email,"password","manarah123"),200).path("accessToken").asText(); }
    JsonNode send(MockHttpServletRequestBuilder r,String token,Object body,int expected) throws Exception {
        if(token!=null) r.header("Authorization","Bearer "+token);
        if(body!=null) r.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        var res=mvc.perform(r).andReturn().getResponse();
        assertThat(res.getStatus()).as(res.getContentAsString(java.nio.charset.StandardCharsets.UTF_8)).isEqualTo(expected);
        String out=res.getContentAsString(); return out.isEmpty()?json.createObjectNode():json.readTree(out);
    }
    long question(Map<String,Object> extra) throws Exception {
        var q=new HashMap<String,Object>(Map.of("difficulty","EASY","stem","Q "+UUID.randomUUID(),"points",10)); q.putAll(extra);
        return send(post("/api/exams/questions"),admin,q,200).path("id").asLong();
    }
    long essay() throws Exception { return question(Map.of("type","ESSAY")); }
    long shortAnswer() throws Exception { return question(Map.of("type","SHORT_ANSWER","correctAnswer","four|4")); }
    long exam(Map<String,Object> extra,Long... qs) throws Exception {
        var e=new HashMap<String,Object>(Map.of("courseId",course,"title","Exam "+UUID.randomUUID(),"durationMinutes",30)); e.putAll(extra);
        long id=send(post("/api/exams"),admin,e,200).path("summary").path("id").asLong();
        for(Long q:qs) send(post("/api/exams/"+id+"/questions"),admin,Map.of("questionId",q),200);
        send(post("/api/exams/"+id+"/publish"),admin,null,200); return id;
    }
    long start(long exam) throws Exception { return send(post("/api/exams/"+exam+"/start"),student,Map.of(),200).path("studentExamId").asLong(); }
    Object answers(Object... qa) { var l=new ArrayList<Map<String,Object>>(); for(int i=0;i<qa.length;i+=2) l.add(Map.of("questionId",qa[i],"answerText",qa[i+1])); return Map.of("answers",l); }
    long pointRows() { return points.findAll().stream().filter(p->p.getStudentId().equals(studentId)).count(); }
    Optional<Double> grade(String type,long source) { return grades.findByTenantIdAndSourceTypeAndSourceIdAndStudentId(tenant,type,source,studentId).map(g->g.getScore()); }
    JsonNode card(long exam) throws Exception { for(JsonNode c:send(get("/api/exams/my"),student,null,200)) if(c.path("id").asLong()==exam) return c; throw new AssertionError(); }
    String file(String folder,String token) throws Exception {
        var req=multipart("/api/files/upload").file(new MockMultipartFile("file","paper.pdf","application/pdf","%PDF-1.4\n".getBytes())).param("folder",folder).header("Authorization","Bearer "+token);
        return json.readTree(mvc.perform(req).andReturn().getResponse().getContentAsString()).path("fileKey").asText();
    }

    @Test void essayResultLeavesOnceAfterTheLastMark() throws Exception {
        long a=shortAnswer(), b=essay(), c=essay(), exam=exam(Map.of(),a,b,c), before=pointRows();
        long attempt=start(exam);
        JsonNode result=send(post("/api/exams/attempts/"+attempt+"/submit"),student,answers(a,"4",b,"first",c,"second"),200);
        assertThat(result.path("needsManualGrade").asBoolean()).isTrue();
        assertThat(result.hasNonNull("score")).isFalse(); assertThat(result.hasNonNull("passed")).isFalse();
        assertThat(card(exam).hasNonNull("myScore")).isFalse();
        send(post("/api/exams/attempts/"+attempt+"/grade"),admin,Map.of("questionId",b,"points",5),200);
        assertThat(grade("EXAM",exam)).isEmpty(); assertThat(pointRows()).isEqualTo(before);
        send(post("/api/exams/attempts/"+attempt+"/grade"),admin,Map.of("questionId",c,"points",7),200);
        assertThat(grade("EXAM",exam)).contains(22.0); assertThat(pointRows()).isEqualTo(before+2); // the exam and its grade
        assertThat(card(exam).path("myScore").asDouble()).isEqualTo(22);
        // Changing a mark afterwards corrects the grade and nothing else.
        send(post("/api/exams/attempts/"+attempt+"/grade"),admin,Map.of("questionId",c,"points",10),200);
        assertThat(grade("EXAM",exam)).contains(25.0); assertThat(pointRows()).isEqualTo(before+2);
    }

    @Test void hiddenReviewKeepsPerQuestionResultsOnTheServer() throws Exception {
        long q=shortAnswer();
        for(String policy:List.of("NEVER","AFTER_CLOSE")) {
            long attempt=start(exam(Map.of("showResults",policy),q));
            assertThat(send(post("/api/exams/attempts/"+attempt+"/submit"),student,answers(q,"4"),200).path("results")).isEmpty();
            assertThat(send(post("/api/exams/attempts/"+attempt+"/submit"),student,answers(q,"4"),200).path("results")).isEmpty();
        }
        long attempt=start(exam(Map.of(),q));
        assertThat(send(post("/api/exams/attempts/"+attempt+"/submit"),student,answers(q,"FOUR"),200).path("results").get(0).path("correct").asBoolean()).isTrue();
    }

    @Test void closingHandsInRunningAttemptsFromTheirSavedAnswers() throws Exception {
        long q=shortAnswer(), exam=exam(Map.of("showResults","AFTER_CLOSE"),q), attempt=start(exam);
        send(put("/api/exams/attempts/"+attempt+"/draft"),student,answers(q,"4"),200);
        assertThat(send(get("/api/exams/"+exam),admin,null,200).path("summary").path("inProgress").asInt()).isEqualTo(1);
        send(post("/api/exams/"+exam+"/close"),admin,null,200);
        assertThat(attempts.findById(attempt).orElseThrow().getStatus()).isEqualTo("GRADED");
        send(put("/api/exams/attempts/"+attempt+"/draft"),student,answers(q,"wrong"),400);
        assertThat(send(post("/api/exams/attempts/"+attempt+"/submit"),student,answers(q,"wrong"),200).path("score").asDouble()).isEqualTo(10);
        assertThat(grade("EXAM",exam)).contains(10.0);
    }

    @Test void expiryJobKeepsWorkingRunAfterRun() throws Exception {
        long q=shortAnswer();
        for(int run=0;run<3;run++) {
            long attempt=start(exam(Map.of(),q));
            var row=attempts.findById(attempt).orElseThrow(); row.setStartedAt(Instant.now().minusSeconds(7200)); attempts.saveAndFlush(row);
            expiry.finishExpired();
            assertThat(attempts.findById(attempt).orElseThrow().getStatus()).isEqualTo("GRADED");
        }
    }

    @Test void choicesStayInPlaceOnResume() throws Exception {
        var opts=new ArrayList<Map<String,Object>>(); for(int i=0;i<8;i++) opts.add(Map.of("text","opt "+i,"correct",i==0));
        long exam=exam(Map.of(),question(Map.of("type","MCQ","options",opts)));
        JsonNode first=send(post("/api/exams/"+exam+"/start"),student,Map.of(),200), again=send(post("/api/exams/"+exam+"/start"),student,Map.of(),200);
        assertThat(again.path("questions")).isEqualTo(first.path("questions"));
    }

    @Test void paperDatesAndAutoDraftAreReallyReplaced() throws Exception {
        String one=file("exams",admin), two=file("exams",admin), foreign=file("exams",login("teacher@manarah.io"));
        Instant open=Instant.now().plusSeconds(3600), close=open.plusSeconds(3600);
        long id=send(post("/api/exams"),admin,Map.of("courseId",course,"title","Paper","pdfKey",one,"startAt",open.toString(),"endAt",close.toString()),200).path("summary").path("id").asLong();
        send(put("/api/exams/"+id),admin,Map.of("pdfKey",foreign),403);
        JsonNode saved=send(put("/api/exams/"+id),admin,Map.of("pdfKey",two,"clearEnd",true),200);
        assertThat(saved.path("summary").path("pdfKey").asText()).isEqualTo(two);
        assertThat(saved.hasNonNull("endAt")).isFalse(); assertThat(saved.hasNonNull("startAt")).isTrue();
        send(post("/api/exams"),admin,Map.of("title","No course"),400);
        // The wizard went back and changed the mix: the same draft is refilled.
        for(int i=0;i<3;i++) question(Map.of("type","ESSAY","subject","auto-"+RUN));
        var auto=new HashMap<String,Object>(Map.of("courseId",course,"title","Auto","subject","auto-"+RUN,"easy",3,"medium",0,"hard",0,"durationMinutes",60));
        long draft=send(post("/api/exams/auto-generate"),admin,auto,200).path("summary").path("id").asLong();
        auto.put("examId",draft); auto.put("easy",2); auto.put("durationMinutes",30);
        JsonNode again=send(post("/api/exams/auto-generate"),admin,auto,200).path("summary");
        assertThat(again.path("id").asLong()).isEqualTo(draft); assertThat(again.path("questionCount").asInt()).isEqualTo(2);
        assertThat(again.path("durationMinutes").asInt()).isEqualTo(30); assertThat(again.path("totalPoints").asDouble()).isEqualTo(20);
    }

    @Test void homeworkEarnsOnceAndAReturnedOneIsNeverTooLate() throws Exception {
        long before=pointRows();
        long id=send(post("/api/homework/assignments"),admin,Map.of("courseId",course,"title","Once","maxScore",10,"allowLate",false,"latePenaltyPercent",10,"startAt",Instant.now().minusSeconds(60).toString(),"deadline",Instant.now().plusSeconds(3600).toString()),200).path("id").asLong();
        long sub=send(post("/api/homework/submit"),student,Map.of("assignmentId",id,"text","one"),200).path("id").asLong();
        send(post("/api/homework/submit"),student,Map.of("assignmentId",id,"text","two"),200);
        assertThat(pointRows()).isEqualTo(before+1);
        send(post("/api/homework/submissions/"+sub+"/return"),admin,Map.of("feedback","show steps"),200);
        var a=assignments.findById(id).orElseThrow(); a.setDeadline(Instant.now().minusSeconds(1)); assignments.saveAndFlush(a);
        // Late answers are refused here, but the teacher asked for this one.
        JsonNode revised=send(post("/api/homework/submit"),student,Map.of("assignmentId",id,"text","three"),200);
        assertThat(revised.path("resubmissions").asInt()).isEqualTo(2);
        send(post("/api/homework/submit"),student,Map.of("assignmentId",id,"text","four"),400);
        a=assignments.findById(id).orElseThrow(); a.setDeadline(Instant.now().plusSeconds(600)); assignments.saveAndFlush(a);
        send(post("/api/homework/submissions/"+sub+"/grade"),admin,Map.of("score",10),200);
        send(post("/api/homework/submissions/"+sub+"/grade"),admin,Map.of("score",8),200);
        assertThat(grade("HOMEWORK",id)).contains(8.0); assertThat(pointRows()).isEqualTo(before+2);
        assertThat(send(put("/api/homework/assignments/"+id),admin,Map.of("clearStart",true),200).hasNonNull("startAt")).isFalse();
    }

    @Test void answeredLessonQuestionCanGoAndScheduledLessonIsAnnouncedOnce() throws Exception {
        long module=send(post("/api/courses/"+course+"/modules"),admin,Map.of("title","M"),200).path("id").asLong();
        long lesson=send(post("/api/courses/modules/"+module+"/lessons"),admin,Map.of("title","L","releaseAt",Instant.now().plusSeconds(3600).toString()),200).path("id").asLong();
        long q=shortAnswer();
        long cp=send(post("/api/courses/lessons/"+lesson+"/checkpoints"),admin,Map.of("questionId",q),200).path("id").asLong();
        send(post("/api/courses/lessons/"+lesson+"/checkpoints"),admin,Map.of("questionId",q,"atSeconds",5),400); // nothing to pause
        send(post("/api/courses/lessons/"+lesson+"/checkpoints"),admin,Map.of("questionId",essay()),400);
        send(post("/api/courses/lessons/"+lesson+"/materials"),admin,Map.of("type","VIDEO","title","yt","url","https://youtu.be/dQw4w9WgXcQ"),200);
        send(post("/api/courses/lessons/"+lesson+"/checkpoints"),admin,Map.of("questionId",q,"atSeconds",5),400);
        send(post("/api/courses/checkpoints/"+cp+"/answer"),student,Map.of("answerText","4"),403); // not open yet
        send(put("/api/learning/lessons/"+lesson+"/progress"),student,Map.of("position",1,"completed",true),403);
        releases.announceReleased(); assertThat(lessons.findById(lesson).orElseThrow().isNewsPending()).isTrue();
        var row=lessons.findById(lesson).orElseThrow(); row.setReleaseAt(Instant.now().minusSeconds(1)); lessons.saveAndFlush(row);
        releases.announceReleased(); assertThat(lessons.findById(lesson).orElseThrow().isNewsPending()).isFalse();
        assertThat(lessons.claimNews(lesson)).isZero();
        assertThat(send(post("/api/courses/checkpoints/"+cp+"/answer"),student,Map.of("answerText","٤"),200).path("correct").asBoolean()).isTrue();
        send(delete("/api/exams/questions/"+q),admin,null,400);
        send(delete("/api/courses/checkpoints/"+cp),admin,null,200);
        send(delete("/api/exams/questions/"+q),admin,null,200);
    }

    @Test void courseTopicsAreForThePeopleOfTheCourse() throws Exception {
        var studied=enrollments.findByTenantIdAndStudentId(tenant,studentId).stream().map(e->e.getCourseId()).toList();
        long other=courses.findByTenantId(tenant).stream().map(c->c.getId()).filter(c->!studied.contains(c)).findFirst().orElseThrow();
        long hidden=send(post("/api/forum/topics"),admin,Map.of("courseId",other,"title","secret 100%","body","b"),200).path("id").asLong();
        long open=send(post("/api/forum/topics"),admin,Map.of("title","general 50% off","body","b"),200).path("id").asLong();
        send(get("/api/forum/topics/"+hidden),student,null,403);
        send(post("/api/forum/topics/"+hidden+"/replies"),student,Map.of("body","x"),403);
        send(post("/api/forum/topics"),student,Map.of("courseId",other,"title","t","body","b"),403);
        assertThat(send(get("/api/forum/topics"),student,null,200).findValuesAsText("id")).contains(""+open).doesNotContain(""+hidden);
        JsonNode page=send(get("/api/forum/topics/search").param("q","0%").param("size","5"),student,null,200);
        assertThat(page.path("content").findValuesAsText("id")).containsExactly(""+open);
        assertThat(send(get("/api/forum/topics/search").param("q","0%"),admin,null,200).path("totalElements").asInt()).isEqualTo(2);
    }

    @Test void schoolTeacherCannotChangeAnothersQuestion() throws Exception {
        String teacher=login("teacher@manarah.io"); long q=question(Map.of("type","ESSAY","subject","nobody teaches this"));
        send(get("/api/exams/questions/"+q),teacher,null,403); send(delete("/api/exams/questions/"+q),teacher,null,403);
        send(put("/api/exams/questions/"+q),teacher,Map.of("type","ESSAY","difficulty","EASY","stem","mine now"),403);
    }
}
