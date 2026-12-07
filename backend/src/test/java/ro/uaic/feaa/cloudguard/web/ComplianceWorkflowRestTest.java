package ro.uaic.feaa.cloudguard.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import com.fasterxml.jackson.databind.JsonNode;

/**
 * Fluxul din diagrama de activitate, prin API: evaluare (US-03), preluare, rezolvare (US-04),
 * excepție de risc (FR-07), vederea pe echipă (C5) și jurnalul de audit (US-05).
 */
class ComplianceWorkflowRestTest extends RestApiTestSupport {

    private static final String JUSTIFICATION = "Am activat criptarea discului pentru orders-db";

    private long resourceId;

    @BeforeEach
    void prepareNonCompliantDatabase() {
        defineNis2();
        resourceId = registerOrdersDb();
        call(HttpMethod.PUT, "/api/resources/" + resourceId + "/policies/NIS2-ENC-001", OFFICER, null);
    }

    private long runAssessmentAndGetViolationId() {
        ResponseEntity<String> response = post("/api/assessments", OFFICER, null);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        return json(response).get("newViolations").get(0).get("id").asLong();
    }

    @Test
    void assessmentCreatesCriticalViolationVisibleOnResourceAndTeam() {
        ResponseEntity<String> response = post("/api/assessments", OFFICER, null);

        JsonNode body = json(response);
        assertThat(body.get("resourcesChecked").asInt()).isEqualTo(1);
        assertThat(body.get("checksPerformed").asInt()).isEqualTo(1);
        assertThat(body.get("newViolationCount").asInt()).isEqualTo(1);
        JsonNode violation = body.get("newViolations").get(0);
        assertThat(violation.get("severity").asText()).isEqualTo("CRITICAL");
        assertThat(violation.get("status").asText()).isEqualTo("OPEN");
        assertThat(violation.get("resourceName").asText()).isEqualTo("orders-db");
        assertThat(violation.get("policyCode").asText()).isEqualTo("NIS2-ENC-001");

        assertThat(json(get("/api/resources/" + resourceId, null)).get("complianceScore").asInt()).isEqualTo(60);
        assertThat(json(get("/api/resources/" + resourceId + "/violations", null))).hasSize(1);
        assertThat(json(get("/api/violations?status=OPEN&severity=CRITICAL", null))).hasSize(1);
        assertThat(json(get("/api/violations?status=RESOLVED", null))).isEmpty();

        JsonNode platformView = json(get("/api/teams/" + platform.getId() + "/compliance", null));
        assertThat(platformView.get("activeViolations").asLong()).isEqualTo(1);
        assertThat(platformView.get("averageComplianceScore").asDouble()).isEqualTo(60.0);
        assertThat(json(get("/api/teams/compliance", null))).hasSize(2);
    }

    @Test
    void secondAssessmentDoesNotDuplicateViolation() {
        runAssessmentAndGetViolationId();

        assertThat(json(post("/api/assessments", OFFICER, null)).get("newViolationCount").asInt()).isZero();
    }

    @Test
    void ownerCannotRunAssessment_403() {
        assertThat(post("/api/assessments", OWNER, null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void reviewThenResolveWithJustification() {
        long id = runAssessmentAndGetViolationId();

        JsonNode review = json(post("/api/violations/" + id + "/review", OWNER, null));
        assertThat(review.get("status").asText()).isEqualTo("UNDER_REVIEW");
        assertThat(review.get("assignedTo").asText()).isEqualTo(OWNER);

        ResponseEntity<String> resolved = post("/api/violations/" + id + "/resolve", OWNER,
                Map.of("justification", JUSTIFICATION));

        assertThat(resolved.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode body = json(resolved);
        assertThat(body.get("status").asText()).isEqualTo("RESOLVED");
        assertThat(body.get("resolution").asText()).isEqualTo(JUSTIFICATION);
        assertThat(body.get("resolvedAt").isNull()).isFalse();
        assertThat(body.get("timeToResolveHours").asLong()).isZero();
        assertThat(json(get("/api/resources/" + resourceId, null)).get("complianceScore").asInt()).isEqualTo(100);
    }

    @Test
    void resolvingOpenViolation_409_andShortJustification_400() {
        long id = runAssessmentAndGetViolationId();

        assertThat(post("/api/violations/" + id + "/resolve", OWNER, Map.of("justification", JUSTIFICATION))
                .getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        post("/api/violations/" + id + "/review", OWNER, null);
        ResponseEntity<String> tooShort = post("/api/violations/" + id + "/resolve", OWNER,
                Map.of("justification", "gata"));
        assertThat(tooShort.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(json(tooShort).get("message").asText()).contains("minimum 20 de caractere");
        assertThat(json(get("/api/violations/" + id, null)).get("status").asText()).isEqualTo("UNDER_REVIEW");
    }

    @Test
    void ownerOfAnotherTeamCannotTakeTheViolation_403() {
        long id = runAssessmentAndGetViolationId();

        assertThat(post("/api/violations/" + id + "/review", OTHER_OWNER, null).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void riskExceptionIsRequestedThenApprovedByOfficer() {
        long id = runAssessmentAndGetViolationId();
        post("/api/violations/" + id + "/review", OWNER, null);
        String validUntil = LocalDate.now().plusDays(60).toString();

        JsonNode requested = json(post("/api/violations/" + id + "/risk-exception", OWNER,
                Map.of("justification", "Migrarea bazei de date este planificată luna viitoare",
                        "validUntil", validUntil)));
        assertThat(requested.get("riskException").get("status").asText()).isEqualTo("PENDING");
        assertThat(requested.get("riskException").get("validUntil").asText()).isEqualTo(validUntil);

        assertThat(post("/api/violations/" + id + "/risk-exception/approve", OWNER, null).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);
        JsonNode approved = json(post("/api/violations/" + id + "/risk-exception/approve", OFFICER, null));

        assertThat(approved.get("status").asText()).isEqualTo("RISK_ACCEPTED");
        assertThat(approved.get("riskException").get("status").asText()).isEqualTo("APPROVED");
        assertThat(approved.get("riskException").get("decidedBy").asText()).isEqualTo(OFFICER);
    }

    @Test
    void rejectedRiskExceptionLeavesViolationUnderReview() {
        long id = runAssessmentAndGetViolationId();
        post("/api/violations/" + id + "/review", OWNER, null);
        post("/api/violations/" + id + "/risk-exception", OWNER,
                Map.of("justification", "Migrarea bazei de date este planificată luna viitoare",
                        "validUntil", LocalDate.now().plusDays(30).toString()));

        JsonNode rejected = json(post("/api/violations/" + id + "/risk-exception/reject", OFFICER, null));

        assertThat(rejected.get("status").asText()).isEqualTo("UNDER_REVIEW");
        assertThat(rejected.get("riskException").get("status").asText()).isEqualTo("REJECTED");
    }

    @Test
    void auditLogIsReadableByAuditorOnly() {
        long id = runAssessmentAndGetViolationId();
        post("/api/violations/" + id + "/review", OWNER, null);
        post("/api/violations/" + id + "/resolve", OWNER, Map.of("justification", JUSTIFICATION));

        ResponseEntity<String> forOwner = get("/api/audit", OWNER);
        assertThat(forOwner.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);

        JsonNode history = json(get("/api/audit/ComplianceViolation/" + id, AUDITOR));
        assertThat(history).hasSize(3);
        assertThat(history.get(0).get("action").asText()).isEqualTo("VIOLATION_CREATED");
        assertThat(history.get(2).get("action").asText()).isEqualTo("VIOLATION_RESOLVED");
        assertThat(history.get(2).get("username").asText()).isEqualTo(OWNER);
        assertThat(history.get(2).get("ipAddress").asText()).isEqualTo("127.0.0.1");
        assertThat(json(get("/api/audit", AUDITOR)).size()).isGreaterThan(3);
    }

    @Test
    void overdueViolationsForOfficer() {
        runAssessmentAndGetViolationId();

        ResponseEntity<String> response = get("/api/violations/overdue", OFFICER);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(json(response)).isEmpty();
        assertThat(get("/api/violations/overdue", OWNER).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }
}
