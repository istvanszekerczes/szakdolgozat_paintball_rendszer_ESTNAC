package com.paintball.app.schedule;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.paintball.app.booking.AdminBookingResponse;

/** Beosztás: autók és dolgozók beosztása, és egy nap kiszámolt terve. */
@RestController
public class ScheduleController {

    private final AssignmentService assignmentService;
    private final ScheduleService scheduleService;
    private final ProposalService proposalService;
    private final DayRunService dayRunService;

    public ScheduleController(AssignmentService assignmentService, ScheduleService scheduleService,
            ProposalService proposalService, DayRunService dayRunService) {
        this.assignmentService = assignmentService;
        this.scheduleService = scheduleService;
        this.proposalService = proposalService;
        this.dayRunService = dayRunService;
    }

    /**
     * GET /api/admin/schedule/runs?from=2026-11-22&to=2026-12-05
     * A játékos napok, mindegyik szétosztva az aznap dolgozó autók között, autónként és naponként egy dolgozóval.
     */
    @GetMapping("/api/admin/schedule/runs")
    public List<DayRunService.DayRuns> runs(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return dayRunService.days(from, to);
    }

    /**
     * PUT /api/admin/schedule/runs
     * Egy dolgozót beoszt egy autó aznapi összes játékára (ha az employeeId null, törli). 409, ha a dolgozó
     * aznap távol van, vagy már másik autóban dolgozik.
     */
    @PutMapping("/api/admin/schedule/runs")
    public ResponseEntity<Void> assignRun(@RequestBody DayRunService.AssignRun request) {
        dayRunService.assign(request.date(), request.carId(), request.employeeId());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/api/admin/bookings/{id}/assignment")
    public AdminBookingResponse assign(@PathVariable Long id, @RequestBody AssignmentRequest request) {
        return AdminBookingResponse.from(assignmentService.assign(id, request.employeeIds()));
    }

    @GetMapping("/api/admin/schedule")
    public ScheduleService.DaySchedule schedule(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return scheduleService.forDay(date);
    }

    /** Egy nap javasolt dolgozói, nem ment semmit. */
    @GetMapping("/api/admin/schedule/proposal")
    public ProposalService.Proposal proposal(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return proposalService.propose(date);
    }

    /** Elmenti egy javaslat beosztásait, amit az admin elfogadott, mindet vagy egyiket sem. */
    @PostMapping("/api/admin/schedule/proposal/apply")
    public ResponseEntity<Void> apply(@RequestBody List<ProposalService.ApplyItem> items) {
        proposalService.apply(items);
        return ResponseEntity.noContent().build();
    }

    /** Egy játék dolgozói, üres listával törli őket. Az autót automatikusan osztjuk be. */
    public record AssignmentRequest(List<Long> employeeIds) {
    }
}
