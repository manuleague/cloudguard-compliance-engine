package ro.uaic.feaa.cloudguard.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import com.fasterxml.jackson.databind.JsonNode;

/** Echipe și utilizatori prin API: /api/teams, /api/users. */
class TeamAndUserRestControllerTest extends RestApiTestSupport {

    @Test
    void listsTeamsAndUsers() {
        JsonNode teams = json(get("/api/teams", null));
        assertThat(teams).hasSize(2);
        assertThat(teams.get(0).get("name").asText()).isEqualTo("Marketing");
        assertThat(teams.get(0).has("resources")).isFalse();

        JsonNode users = json(get("/api/users", null));
        assertThat(users).hasSize(4);
        assertThat(json(get("/api/users?role=AUDITOR", null)).get(0).get("username").asText()).isEqualTo(AUDITOR);
    }

    @Test
    void meReturnsTheActingUserWithTeamId() {
        JsonNode me = json(get("/api/users/me", OWNER));

        assertThat(me.get("username").asText()).isEqualTo(OWNER);
        assertThat(me.get("role").asText()).isEqualTo("RESOURCE_OWNER");
        assertThat(me.get("teamId").asLong()).isEqualTo(platform.getId());
        assertThat(me.has("team")).isFalse();
    }

    @Test
    void officerCreatesTeam_ownerCannot_duplicateIsConflict() {
        ResponseEntity<String> created = post("/api/teams", OFFICER, Map.of("name", "Data"));

        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        long id = json(created).get("id").asLong();
        assertThat(json(get("/api/teams/" + id, null)).get("name").asText()).isEqualTo("Data");
        assertThat(post("/api/teams", OWNER, Map.of("name", "Altă echipă")).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(post("/api/teams", OFFICER, Map.of("name", "Data")).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);
        assertThat(post("/api/teams", OFFICER, Map.of("name", "")).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void officerCreatesUserInTeam() {
        Map<String, Object> body = new HashMap<>();
        body.put("username", "ioana");
        body.put("email", "Ioana@Firma.ro");
        body.put("role", "RESOURCE_OWNER");
        body.put("teamId", marketing.getId());

        ResponseEntity<String> response = post("/api/users", OFFICER, body);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        JsonNode user = json(response);
        assertThat(user.get("email").asText()).isEqualTo("ioana@firma.ro");
        assertThat(user.get("teamId").asLong()).isEqualTo(marketing.getId());
    }

    @Test
    void invalidUsers_areRejected() {
        Map<String, Object> badEmail = new HashMap<>(Map.of("username", "ioana", "email", "nu-e-email",
                "role", "AUDITOR"));
        assertThat(post("/api/users", OFFICER, badEmail).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        Map<String, Object> ownerWithoutTeam = new HashMap<>(Map.of("username", "ioana", "email", "ioana@firma.ro",
                "role", "RESOURCE_OWNER"));
        assertThat(post("/api/users", OFFICER, ownerWithoutTeam).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        Map<String, Object> duplicate = new HashMap<>(Map.of("username", OWNER, "email", "alt@firma.ro",
                "role", "AUDITOR"));
        assertThat(post("/api/users", OFFICER, duplicate).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(post("/api/users", AUDITOR, duplicate).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }
}
