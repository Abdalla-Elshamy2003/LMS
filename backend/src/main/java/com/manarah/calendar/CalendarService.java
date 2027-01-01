package com.manarah.calendar;

import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.academy.TeacherScope;
import com.manarah.audit.AuditService;
import com.manarah.calendar.domain.CalendarEvent;
import com.manarah.calendar.repo.CalendarEventRepository;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.org.repo.BranchRepository;
import com.manarah.security.UserPrincipal;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;

@Service
public class CalendarService {
    private static final ZoneId ZONE = ZoneId.of("Africa/Cairo");
    private static final Set<String> TYPES = Set.of("LECTURE", "EXAM", "DEADLINE", "EVENT", "HOLIDAY", "MEETING");

    private final CalendarEventRepository events;
    private final BranchRepository branches;
    private final TeacherScope teacherScope;
    private final TeacherAcademyRepository academies;
    private final AuditService audit;

    public CalendarService(CalendarEventRepository events, BranchRepository branches, TeacherScope teacherScope,
                           TeacherAcademyRepository academies, AuditService audit) {
        this.events = events; this.branches = branches; this.teacherScope = teacherScope; this.academies = academies; this.audit = audit;
    }

    public record EventRequest(@NotBlank(message = "اختار نوع المناسبة") String type,
                               @NotBlank(message = "اكتب عنوان المناسبة") @Size(max = 150, message = "العنوان طويل، خليه 150 حرف بالكتير") String title,
                               @NotNull(message = "اختار ميعاد البداية") Instant startAt, Instant endAt, Long branchId) {}

    /** {@code editable}: this reader may change or delete it. */
    public record EventView(Long id, String type, String title, Instant startAt, Instant endAt, Long branchId, boolean editable) {}

    public List<EventView> list(UserPrincipal actor, LocalDate from, LocalDate to) {
        LocalDate first = from == null ? LocalDate.now(ZONE) : from, last = to == null ? first.plusDays(60) : to;
        if (last.isBefore(first) || ChronoUnit.DAYS.between(first, last) > 366) throw new BadRequestException("اختار فترة لحد سنة");
        boolean ownSpace = ownSpace(actor);
        Instant end = last.plusDays(1).atStartOfDay(ZONE).toInstant();
        return events.findByTenantIdAndStartAtBetweenOrderByStartAt(actor.getTenantId(), first.atStartOfDay(ZONE).toInstant(), end).stream()
                .filter(e -> e.getStartAt().isBefore(end)).map(e -> view(e, mayEdit(actor, e, ownSpace))).toList();
    }

    @Transactional
    public EventView create(UserPrincipal actor, EventRequest req) {
        CalendarEvent e = new CalendarEvent();
        e.setTenantId(actor.getTenantId());
        e.setCreatedBy(actor.getId());
        apply(e, req);
        events.save(e);
        audit.record(actor, "CREATE_EVENT", "CalendarEvent", e.getId(), null, e.getTitle());
        return view(e, true);
    }

    @Transactional
    public EventView update(UserPrincipal actor, Long id, EventRequest req) {
        CalendarEvent e = editable(actor, id);
        String before = e.getTitle() + " " + e.getStartAt();
        apply(e, req);
        events.save(e);
        audit.record(actor, "UPDATE_EVENT", "CalendarEvent", id, before, e.getTitle() + " " + e.getStartAt());
        return view(e, true);
    }

    @Transactional
    public void delete(UserPrincipal actor, Long id) {
        CalendarEvent e = editable(actor, id);
        events.delete(e);
        audit.record(actor, "DELETE_EVENT", "CalendarEvent", id, e.getTitle(), null);
    }

    private CalendarEvent editable(UserPrincipal actor, Long id) {
        CalendarEvent e = events.findByTenantIdAndId(actor.getTenantId(), id).orElseThrow(() -> NotFoundException.of("المناسبة", id));
        if (!mayEdit(actor, e, ownSpace(actor))) throw new ForbiddenException("المناسبة دي ضافها حد تاني. اطلب منه أو من الإدارة يعدّلها");
        return e;
    }

    /** The office edits everything; in a teacher's own space so do the teacher and assistant; in a school, only what you added. */
    private static boolean mayEdit(UserPrincipal actor, CalendarEvent e, boolean ownSpace) {
        return actor.isAdmin() || ownSpace || actor.isStaff() && actor.getId().equals(e.getCreatedBy());
    }

    private boolean ownSpace(UserPrincipal actor) {
        Long teacherId = teacherScope.teacherIdFor(actor);
        return teacherId != null && academies.findByTenantId(actor.getTenantId()).filter(a -> teacherId.equals(a.getTeacherId())).isPresent();
    }

    private void apply(CalendarEvent e, EventRequest req) {
        if (!TYPES.contains(req.type())) throw new BadRequestException("نوع المناسبة غير معروف");
        if (req.endAt() != null && !req.endAt().isAfter(req.startAt())) throw new BadRequestException("النهاية لازم تبقى بعد البداية");
        if (Math.abs(ChronoUnit.DAYS.between(Instant.now(), req.startAt())) > 1100) throw new BadRequestException("راجع تاريخ المناسبة");
        if (req.branchId() != null && branches.findByTenantIdAndId(e.getTenantId(), req.branchId()).isEmpty()) throw new BadRequestException("الفرع غير موجود");
        e.setType(req.type()); e.setTitle(req.title().trim()); e.setStartAt(req.startAt()); e.setEndAt(req.endAt()); e.setBranchId(req.branchId());
    }

    private static EventView view(CalendarEvent e, boolean editable) {
        return new EventView(e.getId(), e.getType(), e.getTitle(), e.getStartAt(), e.getEndAt(), e.getBranchId(), editable);
    }
}
