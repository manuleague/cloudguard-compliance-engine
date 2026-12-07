package ro.uaic.feaa.cloudguard.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import com.fasterxml.jackson.databind.JsonNode;

/** US-01, FR-02, US-02 prin API: /api/resources. */
class CloudResourceRestControllerTest extends RestApiTestSupport {

    @Test
    void ownerRegistersResource_201WithLocationAndJsonBody() {
        ResponseEntity<String> response = post("/api/resources", OWNER, ORDERS_DB_JSON);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        JsonNode body = json(response);
        assertThat(response.getHeaders().getLocation()).hasToString("/api/resources/" + body.get("id").asLong());
        assertThat(body.get("externalId").asText()).isEqualTo("aws-rds-orders");
        assertThat(body.get("teamId").asLong()).isEqualTo(platform.getId());
        assertThat(body.get("configuration").get("openPorts").get(0).asInt()).isEqualTo(5432);
        assertThat(body.get("complianceScore").asInt()).isEqualTo(100);
        assertThat(body.has("team")).isFalse();
    }

    @Test
    void requestWithoutUserHeader_401() {
        ResponseEntity<String> response = post("/api/resources", null, ORDERS_DB_JSON);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(json(response).get("message").asText()).contains("X-User");
    }

    @Test
    void unknownUser_401() {
        assertThat(post("/api/resources", "intrus", ORDERS_DB_JSON).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void invalidResource_400WithValidationMessages() {
        String withoutName = ORDERS_DB_JSON.replace("\"orders-db\"", "\"\"");

        ResponseEntity<String> response = post("/api/resources", OWNER, withoutName);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(json(response).get("errors").toString()).contains("Numele resursei este obligatoriu");
    }

    @Test
    void duplicateExternalId_400() {
        registerOrdersDb();

        ResponseEntity<String> response = post("/api/resources", OWNER, ORDERS_DB_JSON);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(json(response).get("message").asText()).contains("aws-rds-orders");
    }

    @Test
    void securityOfficerCannotRegisterResources_403() {
        assertThat(post("/api/resources", OFFICER, ORDERS_DB_JSON).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void getByIdAndFilteredList() {
        long id = registerOrdersDb();

        assertThat(json(get("/api/resources/" + id, AUDITOR)).get("name").asText()).isEqualTo("orders-db");
        assertThat(json(get("/api/resources?environment=PRODUCTION&team=Platform", null))).hasSize(1);
        assertThat(json(get("/api/resources?environment=STAGING", null))).isEmpty();
        assertThat(get("/api/resources/999", null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(get("/api/resources?environment=MOON", null).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void ownerUpdatesResource_externalIdStaysTheSame() {
        long id = registerOrdersDb();
        String change = ORDERS_DB_JSON.replace("\"aws-rds-orders\"", "\"altceva\"")
                .replace("\"orders-db\"", "\"orders-db-v2\"")
                .replace("\"encryptionEnabled\": false", "\"encryptionEnabled\": true");

        ResponseEntity<String> response = call(HttpMethod.PUT, "/api/resources/" + id, OWNER, change);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode body = json(response);
        assertThat(body.get("name").asText()).isEqualTo("orders-db-v2");
        assertThat(body.get("externalId").asText()).isEqualTo("aws-rds-orders");
        assertThat(body.get("configuration").get("encryptionEnabled").asBoolean()).isTrue();
    }

    @Test
    void ownerOfAnotherTeamCannotUpdateOrDelete_403() {
        long id = registerOrdersDb();

        assertThat(call(HttpMethod.PUT, "/api/resources/" + id, OTHER_OWNER, ORDERS_DB_JSON).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.DELETE, "/api/resources/" + id, OTHER_OWNER, null).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void ownerDeletesResource_204ThenNotFound() {
        long id = registerOrdersDb();

        assertThat(call(HttpMethod.DELETE, "/api/resources/" + id, OWNER, null).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(get("/api/resources/" + id, OWNER).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void officerAssignsPolicyToResource() {
        defineNis2();
        long id = registerOrdersDb();

        ResponseEntity<String> response = call(HttpMethod.PUT, "/api/resources/" + id + "/policies/NIS2-ENC-001",
                OFFICER, null);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json(response).get("policyCodes").get(0).asText()).isEqualTo("NIS2-ENC-001");
        assertThat(call(HttpMethod.PUT, "/api/resources/" + id + "/policies/NIS2-XXX-999", OFFICER, null)
                .getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
}
