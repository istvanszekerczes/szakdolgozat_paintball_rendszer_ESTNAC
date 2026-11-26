package com.paintball.app.employee;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.paintball.app.auth.EmployeeLoginService;
import com.paintball.app.auth.EmployeeLoginService.LoginInfo;
import com.paintball.app.auth.EmployeeLoginService.NewPassword;

/**
 * Dolgozók kezelése (Alkalmazottak) és a dolgozók dashboard belépései. Ha egy dolgozónak van belépése, a jelszava
 * és a távollétei az övéi: az admin csak olvasni tudja a távolléteket (a dolgozó oldala a MeController). Egy törölt dolgozó, aki régebbi játékokon dolgozott,
 * active=false értékkel az adatbázisban marad, így a lista a régi játékokhoz még visszaadja, az oldal elrejti.
 */
@RestController
@RequestMapping("/api/admin/employees")
public class EmployeeController {

    private final EmployeeService employeeService;
    private final EmployeeLoginService loginService;

    public EmployeeController(EmployeeService employeeService, EmployeeLoginService loginService) {
        this.employeeService = employeeService;
        this.loginService = loginService;
    }

    @GetMapping
    public List<EmployeeResponse> list() {
        List<Employee> employees = employeeService.list();
        Map<Long, LoginInfo> logins = loginService.loginsOf(employees.stream().map(Employee::getId).toList());
        return employees.stream().map(e -> EmployeeResponse.from(e, logins.get(e.getId()))).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EmployeeResponse create(@Valid @RequestBody EmployeeRequest request) {
        return EmployeeResponse.from(employeeService.create(request), null);
    }

    @PutMapping("/{id}")
    public EmployeeResponse update(@PathVariable Long id, @Valid @RequestBody EmployeeRequest request) {
        Employee employee = employeeService.update(id, request);
        return EmployeeResponse.from(employee, loginService.loginsOf(List.of(id)).get(id));
    }

    /**
     * DELETE /api/admin/employees/{id}
     * Leveszi a dolgozót minden mai és későbbi játékról, és törli a belépését. Ha dolgozott már korábbi játékon,
     * csak elrejtjük (active=false), különben végleg töröljük.
     */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        employeeService.delete(id);
    }

    /**
     * POST /api/admin/employees/{id}/login
     * Létrehozza a dolgozó dashboard belépését egy egyszeri jelszóval. A jelszó csak ebben a válaszban van benne.
     */
    @PostMapping("/{id}/login")
    @ResponseStatus(HttpStatus.CREATED)
    public NewPassword createLogin(@PathVariable Long id) {
        return loginService.create(id);
    }

    @GetMapping("/{id}/exclusions")
    public List<ExclusionResponse> exclusions(@PathVariable Long id) {
        return employeeService.exclusions(id).stream().map(ExclusionResponse::from).toList();
    }

    /**
     * POST /api/admin/employees/{id}/exclusions
     * Csak belépés nélküli dolgozóknak, a többiek maguk adják meg a távollétüket (409).
     */
    @PostMapping("/{id}/exclusions")
    @ResponseStatus(HttpStatus.CREATED)
    public ExclusionResponse addExclusion(@PathVariable Long id, @Valid @RequestBody ExclusionRequest request) {
        return ExclusionResponse.from(employeeService.addExclusionByAdmin(id, request));
    }

    /**
     * DELETE /api/admin/employees/{id}/exclusions/{exclusionId}
     * Csak belépés nélküli dolgozóknak (különben 409).
     */
    @DeleteMapping("/{id}/exclusions/{exclusionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteExclusion(@PathVariable Long id, @PathVariable Long exclusionId) {
        employeeService.deleteExclusionByAdmin(id, exclusionId);
    }

    /** A {@code login} null, ha a dolgozónak nincs dashboard belépése. */
    public record EmployeeResponse(Long id, String name, String phone, EmploymentType employmentType,
            boolean active, LoginInfo login) {

        static EmployeeResponse from(Employee e, LoginInfo login) {
            return new EmployeeResponse(e.getId(), e.getName(), e.getPhone(), e.getEmploymentType(), e.isActive(),
                    login);
        }
    }

    public record ExclusionResponse(Long id, LocalDate dateFrom, LocalDate dateTo, String reason) {

        static ExclusionResponse from(EmployeeExclusion x) {
            return new ExclusionResponse(x.getId(), x.getDateFrom(), x.getDateTo(), x.getReason());
        }
    }
}
