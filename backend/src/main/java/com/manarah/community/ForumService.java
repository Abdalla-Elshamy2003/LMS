package com.manarah.community;

import com.manarah.common.web.PageResponse;
import com.manarah.course.LearningService;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.data.domain.PageRequest;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.tenant.TenantContext;
import com.manarah.community.ForumDtos.*;
import com.manarah.community.domain.ForumLike;
import com.manarah.community.domain.ForumReply;
import com.manarah.community.domain.ForumTopic;
import com.manarah.community.repo.ForumLikeRepository;
import com.manarah.community.repo.ForumReplyRepository;
import com.manarah.community.repo.ForumTopicRepository;
import com.manarah.course.repo.CourseRepository;
import com.manarah.security.UserPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class ForumService {

    private final ForumTopicRepository topics;
    private final ForumReplyRepository replies;
    private final ForumLikeRepository likes;
    private final CourseRepository courses;
    private final LearningService learning;

    public ForumService(ForumTopicRepository topics, ForumReplyRepository replies, ForumLikeRepository likes,
                        CourseRepository courses, LearningService learning) {
        this.learning = learning;
        this.topics = topics;
        this.replies = replies;
        this.likes = likes;
        this.courses = courses;
    }

    public List<TopicView> list(Long courseId, UserPrincipal actor) {
        Long tenantId = TenantContext.require();
        if (courseId != null) learning.access(actor, courseId, false);
        var visible = learning.visibleCourseIds(actor);
        var rows = courseId != null
                ? topics.findByTenantIdAndCourseIdOrderByPinnedDescLastActivityAtDesc(tenantId, courseId)
                : topics.findByTenantIdOrderByPinnedDescLastActivityAtDesc(tenantId).stream()
                        .filter(t -> t.getCourseId() == null || visible.contains(t.getCourseId())).toList();
        return toViews(tenantId, rows, actor);
    }

    /** One page of what this person may read: general topics plus those of their courses, newest activity first. */
    public PageResponse<TopicView> search(UserPrincipal actor, Long courseId, String q, int page, int size) {
        Long tenantId = TenantContext.require();
        if (courseId != null) learning.access(actor, courseId, false);
        var scope = courseId != null ? java.util.Set.of(courseId) : learning.visibleCourseIds(actor);
        String needle = q == null || q.isBlank() ? null : "%" + q.trim().toLowerCase().replaceAll("([%_\\\\])", "\\\\$1") + "%";
        var rows = topics.search(tenantId, scope.isEmpty() ? java.util.Set.of(-1L) : scope, courseId == null, needle,
                PageRequest.of(Math.max(0, page), Math.max(1, Math.min(50, size))));
        return new PageResponse<>(toViews(tenantId, rows.getContent(), actor), rows.getNumber(), rows.getSize(), rows.getTotalElements(), rows.getTotalPages());
    }

    /** A topic inside a course is for the people of that course only. */
    private ForumTopic readable(UserPrincipal actor, Long topicId) {
        ForumTopic t = topics.findByTenantIdAndId(TenantContext.require(), topicId).orElseThrow(() -> NotFoundException.of("الموضوع", topicId));
        if (t.getCourseId() != null) learning.access(actor, t.getCourseId(), false);
        return t;
    }

    public TopicDetail get(Long topicId, UserPrincipal actor) {
        Long tenantId = TenantContext.require();
        ForumTopic t = readable(actor, topicId);
        List<ReplyView> rv = replies.findByTenantIdAndTopicIdOrderByCreatedAtAsc(tenantId, topicId).stream()
                .map(r -> new ReplyView(r.getId(), r.getAuthorUserId(), r.getAuthorName(), r.getBody(), r.getCreatedAt()))
                .toList();
        return new TopicDetail(toView(t, actor), rv);
    }

    @Transactional
    public TopicView createTopic(UserPrincipal actor, CreateTopicRequest req) {
        Long tenantId = TenantContext.require();
        if (req.courseId() != null) learning.access(actor, req.courseId(), false);
        ForumTopic t = new ForumTopic();
        t.setTenantId(tenantId);
        t.setCourseId(req.courseId());
        t.setAuthorUserId(actor.getId());
        t.setAuthorName(actor.getFullName());
        t.setTitle(limited(req.title(), 200, "عنوان الموضوع"));
        t.setBody(limited(req.body(), 5000, "تفاصيل الموضوع"));
        topics.save(t);
        return toView(t, actor);
    }

    @Transactional
    public ReplyView addReply(UserPrincipal actor, Long topicId, CreateReplyRequest req) {
        Long tenantId = TenantContext.require();
        ForumTopic t = readable(actor, topicId);
        ForumReply r = new ForumReply();
        r.setTenantId(tenantId);
        r.setTopicId(topicId);
        r.setAuthorUserId(actor.getId());
        r.setAuthorName(actor.getFullName());
        r.setBody(limited(req.body(), 3000, "الرد"));
        replies.save(r);
        t.setReplyCount(t.getReplyCount() + 1);
        t.setLastActivityAt(Instant.now());
        topics.save(t);
        return new ReplyView(r.getId(), r.getAuthorUserId(), r.getAuthorName(), r.getBody(), r.getCreatedAt());
    }

    /** Toggles the caller's like on a topic — a second call un-likes it, rather than double-counting. */
    @Transactional
    public TopicView toggleLike(UserPrincipal actor, Long topicId) {
        Long tenantId = TenantContext.require();
        ForumTopic t = readable(actor, topicId);
        var existing = likes.findByTenantIdAndTopicIdAndUserId(tenantId, topicId, actor.getId());
        if (existing.isPresent()) {
            likes.delete(existing.get());
            t.setLikeCount(Math.max(0, t.getLikeCount() - 1));
        } else {
            ForumLike l = new ForumLike();
            l.setTenantId(tenantId);
            l.setTopicId(topicId);
            l.setUserId(actor.getId());
            likes.save(l);
            t.setLikeCount(t.getLikeCount() + 1);
        }
        topics.save(t);
        return toView(t, actor);
    }

    /** Removes a topic with its replies and likes: its author can take it back, staff can moderate. */
    @Transactional
    public void deleteTopic(UserPrincipal actor, Long topicId) {
        Long tenantId = TenantContext.require();
        ForumTopic t = readable(actor, topicId);
        requireOwnerOrModerator(actor, t.getAuthorUserId(), "تقدر تمسح مواضيعك انت بس");
        replies.deleteAll(replies.findByTenantIdAndTopicIdOrderByCreatedAtAsc(tenantId, topicId));
        likes.deleteAll(likes.findByTenantIdAndTopicId(tenantId, topicId));
        topics.delete(t);
    }

    /** Removes one reply (its author or staff) and keeps the topic's reply count true. */
    @Transactional
    public void deleteReply(UserPrincipal actor, Long topicId, Long replyId) {
        Long tenantId = TenantContext.require();
        ForumTopic t = readable(actor, topicId);
        ForumReply r = replies.findById(replyId).filter(x -> tenantId.equals(x.getTenantId()) && topicId.equals(x.getTopicId()))
                .orElseThrow(() -> NotFoundException.of("الرد", replyId));
        requireOwnerOrModerator(actor, r.getAuthorUserId(), "تقدر تمسح ردودك انت بس");
        replies.delete(r);
        t.setReplyCount(Math.max(0, t.getReplyCount() - 1));
        topics.save(t);
    }

    private static final java.util.Set<com.manarah.identity.domain.Role> MODERATORS = java.util.EnumSet.of(
            com.manarah.identity.domain.Role.SUPER_ADMIN, com.manarah.identity.domain.Role.BRANCH_ADMIN,
            com.manarah.identity.domain.Role.ACADEMIC_MANAGER, com.manarah.identity.domain.Role.TEACHER,
            com.manarah.identity.domain.Role.ASSISTANT, com.manarah.identity.domain.Role.CENTER_ADMIN,
            com.manarah.identity.domain.Role.CONTENT_MANAGER);

    static boolean canModerate(UserPrincipal actor) { return actor != null && MODERATORS.contains(actor.getRole()); }

    private static void requireOwnerOrModerator(UserPrincipal actor, Long authorId, String message) {
        if (actor.getId().equals(authorId) || canModerate(actor)) return;
        throw new org.springframework.security.access.AccessDeniedException(message);
    }

    private static String limited(String value, int max, String field) {
        String v = value == null ? "" : value.trim();
        if (v.isEmpty()) throw new com.manarah.common.exception.ApiExceptions.BadRequestException("اكتب " + field);
        if (v.length() > max) throw new com.manarah.common.exception.ApiExceptions.BadRequestException(field + " طويل — الحد " + max + " حرف");
        return v;
    }

    private TopicView toView(ForumTopic t, UserPrincipal actor) {
        return toViews(t.getTenantId(), List.of(t), actor).getFirst();
    }

    private List<TopicView> toViews(Long tenantId, List<ForumTopic> rows, UserPrincipal actor) {
        if (rows.isEmpty()) return List.of();
        Map<Long, String> titles = new HashMap<>();
        for (var c : courses.findAllById(rows.stream().map(ForumTopic::getCourseId).filter(Objects::nonNull).distinct().toList()))
            if (tenantId.equals(c.getTenantId())) titles.put(c.getId(), c.getTitle());
        var liked = new HashSet<Long>();
        likes.findByTenantIdAndUserIdAndTopicIdIn(tenantId, actor.getId(), rows.stream().map(ForumTopic::getId).toList())
                .forEach(l -> liked.add(l.getTopicId()));
        return rows.stream().map(t -> new TopicView(t.getId(), t.getCourseId(), titles.get(t.getCourseId()), t.getAuthorUserId(), t.getAuthorName(),
                t.getTitle(), t.getBody(), t.isPinned(), t.getReplyCount(), t.getLikeCount(), liked.contains(t.getId()),
                t.getCreatedAt(), t.getLastActivityAt())).toList();
    }
}
