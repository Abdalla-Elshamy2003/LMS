package com.manarah.org;

import com.manarah.audit.AuditService;
import com.manarah.calendar.repo.ScheduleSlotRepository;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.util.Phones;
import com.manarah.org.domain.Branch;
import com.manarah.org.domain.Room;
import com.manarah.org.repo.BranchRepository;
import com.manarah.org.repo.RoomRepository;
import com.manarah.security.UserPrincipal;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** The academy's branches and the rooms in them. One in use is renamed, not deleted: schedules and past sessions point at it. */
@Service
public class OrgService {
    private final BranchRepository branches;
    private final RoomRepository rooms;
    private final ScheduleSlotRepository slots;
    private final AuditService audit;

    public OrgService(BranchRepository branches, RoomRepository rooms, ScheduleSlotRepository slots, AuditService audit) {
        this.branches = branches; this.rooms = rooms; this.slots = slots; this.audit = audit;
    }

    public record BranchRequest(String name, String address, String phone) {}

    public record RoomRequest(Long branchId, String name, Integer capacity, Boolean hasProjector, Boolean hasAc) {}

    public List<Branch> branches(UserPrincipal actor) { return branches.findByTenantIdOrderByName(actor.getTenantId()); }

    public List<Room> rooms(UserPrincipal actor) { return rooms.findByTenantIdOrderByName(actor.getTenantId()); }

    /** {@code id} null: a new one. */
    @Transactional
    public Branch saveBranch(UserPrincipal actor, Long id, BranchRequest req) {
        Long tenantId = actor.getTenantId();
        Branch b = id == null ? new Branch() : branch(tenantId, id);
        String name = name(req.name(), "الفرع");
        if (branches(actor).stream().anyMatch(x -> !x.getId().equals(id) && name.equalsIgnoreCase(x.getName()))) throw new ConflictException("فيه فرع بنفس الاسم");
        String address = req.address() == null || req.address().isBlank() ? null : req.address().trim();
        if (address != null && address.length() > 250) throw new BadRequestException("العنوان طويل، خليه 250 حرف بالكتير");
        String before = b.getName();
        b.setTenantId(tenantId); b.setName(name); b.setAddress(address); b.setPhone(Phones.optional(req.phone()));
        branches.save(b);
        audit.record(actor, id == null ? "CREATE_BRANCH" : "UPDATE_BRANCH", "Branch", b.getId(), before, name);
        return b;
    }

    @Transactional
    public void deleteBranch(UserPrincipal actor, Long id) {
        Branch b = branch(actor.getTenantId(), id);
        if (!rooms.findByTenantIdAndBranchId(actor.getTenantId(), id).isEmpty()) throw new ConflictException("الفرع فيه قاعات. امسحها أو انقلها لفرع تاني الأول");
        try { branches.delete(b); branches.flush(); }
        catch (DataIntegrityViolationException e) { throw new ConflictException("الفرع مربوط بطلاب أو كورسات أو موظفين، فمينفعش يتمسح"); }
        audit.record(actor, "DELETE_BRANCH", "Branch", id, b.getName(), null);
    }

    /** {@code id} null: a new one. */
    @Transactional
    public Room saveRoom(UserPrincipal actor, Long id, RoomRequest req) {
        Long tenantId = actor.getTenantId();
        Room r = id == null ? new Room() : room(tenantId, id);
        if (req.branchId() == null) throw new BadRequestException("اختار الفرع");
        branch(tenantId, req.branchId());
        String name = name(req.name(), "القاعة");
        if (rooms.findByTenantIdAndBranchId(tenantId, req.branchId()).stream().anyMatch(x -> !x.getId().equals(id) && name.equalsIgnoreCase(x.getName())))
            throw new ConflictException("فيه قاعة بنفس الاسم في الفرع ده");
        int capacity = req.capacity() == null ? 30 : req.capacity();
        if (capacity < 1 || capacity > 5000) throw new BadRequestException("سعة القاعة من 1 لـ5000");
        String before = r.getName();
        r.setTenantId(tenantId); r.setBranchId(req.branchId()); r.setName(name); r.setCapacity(capacity);
        r.setHasProjector(Boolean.TRUE.equals(req.hasProjector())); r.setHasAc(Boolean.TRUE.equals(req.hasAc()));
        rooms.save(r);
        audit.record(actor, id == null ? "CREATE_ROOM" : "UPDATE_ROOM", "Room", r.getId(), before, name);
        return r;
    }

    @Transactional
    public void deleteRoom(UserPrincipal actor, Long id) {
        Room r = room(actor.getTenantId(), id);
        if (slots.existsByTenantIdAndRoomIdAndActiveTrue(actor.getTenantId(), id)) throw new ConflictException("القاعة عليها مواعيد في الجدول. غيّر قاعتها الأول");
        try { rooms.delete(r); rooms.flush(); }
        catch (DataIntegrityViolationException e) { throw new ConflictException("القاعة اتعمل فيها حصص أو ليها مجموعات، فمش هتتمسح. تقدر تغيّر اسمها"); }
        audit.record(actor, "DELETE_ROOM", "Room", id, r.getName(), null);
    }

    private Branch branch(Long tenantId, Long id) { return branches.findByTenantIdAndId(tenantId, id).orElseThrow(() -> NotFoundException.of("الفرع", id)); }
    private Room room(Long tenantId, Long id) { return rooms.findByTenantIdAndId(tenantId, id).orElseThrow(() -> NotFoundException.of("القاعة", id)); }

    private static String name(String raw, String what) {
        String name = raw == null ? "" : raw.trim();
        if (name.isEmpty() || name.length() > 80) throw new BadRequestException("اكتب اسم " + what + " (لحد 80 حرف)");
        return name;
    }
}
