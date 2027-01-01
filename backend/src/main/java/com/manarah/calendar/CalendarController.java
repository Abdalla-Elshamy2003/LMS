package com.manarah.calendar;

import com.manarah.security.UserPrincipal;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** One-off dates of the academy — an exam day, a holiday, a parents' meeting — beside the weekly schedule. */
@RestController
@RequestMapping("/api/calendar")
@Tag(name = "Calendar")
public class CalendarController {
    private static final String STAFF = "hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER','TEACHER','ASSISTANT')";

    private final CalendarService service;

    public CalendarController(CalendarService service) { this.service = service; }

    /** Events on the given days, both included; by default from today to 60 days ahead. At most a year at a time. */
    @GetMapping
    public List<CalendarService.EventView> list(@AuthenticationPrincipal UserPrincipal actor,
                                                @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                                @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.list(actor, from, to);
    }

    @PostMapping
    @PreAuthorize(STAFF)
    public CalendarService.EventView create(@AuthenticationPrincipal UserPrincipal actor, @Valid @RequestBody CalendarService.EventRequest req) {
        return service.create(actor, req);
    }

    @PutMapping("/{id}")
    @PreAuthorize(STAFF)
    public CalendarService.EventView update(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id,
                                            @Valid @RequestBody CalendarService.EventRequest req) {
        return service.update(actor, id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize(STAFF)
    public void delete(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id) { service.delete(actor, id); }
}
