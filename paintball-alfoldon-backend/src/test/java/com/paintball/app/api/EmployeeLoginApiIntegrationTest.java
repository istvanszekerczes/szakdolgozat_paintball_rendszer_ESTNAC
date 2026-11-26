package com.paintball.app.api;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** Dolgozói belépések: egyszeri jelszó, első jelszócsere, saját naptár és távollétek, törlés. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class EmployeeLoginApiIntegrationTest {

    @Autowired
    private MockMvc mvc;

    private final LocalDate today = LocalDate.now(ZoneId.of("Europe/Budapest"));
    private final LocalDate playDate = today.plusDays(14);

    @Test
    void employeeLoginFromCreationToDeletion() throws Exception {
        String admin = bearer(login("admin", "admin-password"));
        mvc.perform(post("/api/admin/employees").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Kiss Péter\",\"employmentType\":\"FULL_TIME\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.login").doesNotExist());

        String created = mvc.perform(post("/api/admin/employees/1/login").header("Authorization", admin))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("kiss.peter"))
                .andReturn().getResponse().getContentAsString();
        String oneTime = field(created, "oneTimePassword");
        mvc.perform(post("/api/admin/employees/1/login").header("Authorization", admin))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/admin/employees").header("Authorization", admin))
                .andExpect(jsonPath("$[0].login.username").value("kiss.peter"))
                .andExpect(jsonPath("$[0].login.pending").value(true));

        // Az egyszeri jelszó csak az első jelszócserére jó.
        String firstBody = mvc.perform(post("/api/admin/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(credentials("kiss.peter", oneTime)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(true))
                .andExpect(jsonPath("$.role").value("EMPLOYEE"))
                .andExpect(jsonPath("$.displayName").value("Kiss Péter"))
                .andReturn().getResponse().getContentAsString();
        String first = bearer(field(firstBody, "token"));
        mvc.perform(get("/api/admin/me/exclusions").header("Authorization", first)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/auth/initial-password").header("Authorization", first)
                .contentType(MediaType.APPLICATION_JSON).content("{\"newPassword\":\"" + oneTime + "\"}"))
                .andExpect(status().isUnprocessableContent());
        mvc.perform(post("/api/admin/auth/initial-password").header("Authorization", first)
                .contentType(MediaType.APPLICATION_JSON).content("{\"newPassword\":\"sajat-jelszo-1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(false));

        mvc.perform(post("/api/admin/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(credentials("kiss.peter", oneTime)))
                .andExpect(status().isUnauthorized());
        String employee = bearer(login("kiss.peter", "sajat-jelszo-1"));

        // A dolgozók csak a saját oldalaikat érik el.
        mvc.perform(get("/api/admin/bookings").header("Authorization", employee)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/me/exclusions").header("Authorization", employee)
                .contentType(MediaType.APPLICATION_JSON)
                .content(range(today.minusDays(1), today.minusDays(1))))
                .andExpect(status().isUnprocessableContent());
        mvc.perform(post("/api/admin/me/exclusions").header("Authorization", employee)
                .contentType(MediaType.APPLICATION_JSON).content(range(playDate.plusDays(1), playDate.plusDays(2))))
                .andExpect(status().isCreated());
        mvc.perform(get("/api/admin/me/exclusions").header("Authorization", employee))
                .andExpect(jsonPath("$", hasSize(1)));

        // Saját naptár: egy játék, amire az admin beosztotta, és aznapra nincs távollét.
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(bookingJson()))
                .andExpect(status().isCreated());
        mvc.perform(put("/api/admin/bookings/1/assignment").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"employeeIds\":[1]}"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/admin/me/games").header("Authorization", employee)
                .param("from", playDate.withDayOfMonth(1).toString())
                .param("to", playDate.withDayOfMonth(playDate.lengthOfMonth()).toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].venueName").exists())
                .andExpect(jsonPath("$[0].coworkers", hasSize(0)));
        mvc.perform(get("/api/admin/me/games/upcoming").header("Authorization", employee))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].departFrom").doesNotExist())
                .andExpect(jsonPath("$[0].departAt").exists())
                .andExpect(jsonPath("$[0].backAt").exists());
        mvc.perform(post("/api/admin/me/exclusions").header("Authorization", employee)
                .contentType(MediaType.APPLICATION_JSON).content(range(playDate, playDate)))
                .andExpect(status().isUnprocessableContent());

        // Ha van belépése, a távollétek a dolgozóéi: az admin olvashatja, de nem módosíthatja őket.
        mvc.perform(get("/api/admin/employees/1/exclusions").header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(post("/api/admin/employees/1/exclusions").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content(range(playDate.plusDays(5), playDate.plusDays(5))))
                .andExpect(status().isConflict());
        mvc.perform(delete("/api/admin/employees/1/exclusions/1").header("Authorization", admin))
                .andExpect(status().isConflict());

        // A dolgozó törlése azonnal kizárja őt.
        mvc.perform(delete("/api/admin/employees/1").header("Authorization", admin))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/admin/me/exclusions").header("Authorization", employee))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/admin/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(credentials("kiss.peter", "sajat-jelszo-1")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deletingAnEmployeeTakesThemOffComingGamesAndDeletesTheLogin() throws Exception {
        String admin = bearer(login("admin", "admin-password"));
        mvc.perform(post("/api/admin/employees").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Nagy Anna\",\"employmentType\":\"ON_CALL\"}"))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/admin/employees/1/login").header("Authorization", admin))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(bookingJson()))
                .andExpect(status().isCreated());
        mvc.perform(put("/api/admin/bookings/1/assignment").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"employeeIds\":[1]}"))
                .andExpect(status().isOk());

        mvc.perform(delete("/api/admin/employees/1").header("Authorization", admin))
                .andExpect(status().isNoContent());

        // Nem dolgozott korábbi játékon, így végleg törlődik, és vele a helye a következő játékon is.
        mvc.perform(get("/api/admin/employees").header("Authorization", admin))
                .andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/admin/bookings/1").header("Authorization", admin))
                .andExpect(jsonPath("$.employees", hasSize(0)));
        mvc.perform(post("/api/admin/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(credentials("nagy.anna", "barmi-jelszo")))
                .andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/admin/employees/1").header("Authorization", admin))
                .andExpect(status().isNotFound());
    }

    private String login(String username, String password) throws Exception {
        String body = mvc.perform(post("/api/admin/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(credentials(username, password)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return field(body, "token");
    }

    private static String bearer(String token) {
        return "Bearer " + token;
    }

    private static String field(String json, String name) {
        Matcher matcher = Pattern.compile("\"" + name + "\":\"([^\"]+)\"").matcher(json);
        matcher.find();
        return matcher.group(1);
    }

    private static String credentials(String username, String password) {
        return "{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, password);
    }

    private static String range(LocalDate from, LocalDate to) {
        return "{\"dateFrom\":\"%s\",\"dateTo\":\"%s\"}".formatted(from, to);
    }

    private String bookingJson() {
        return """
                {"venueSlug":"szeged","date":"%s","startTime":"10:00","headcount":20,
                 "name":"Kiss Béla","email":"bela@example.com","phone":"+36 30 123 4567"}
                """.formatted(playDate);
    }
}
