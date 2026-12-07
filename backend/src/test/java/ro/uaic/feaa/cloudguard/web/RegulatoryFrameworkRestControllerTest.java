package ro.uaic.feaa.cloudguard.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import com.fasterxml.jackson.databind.JsonNode;

import ro.uaic.feaa.cloudguard.domain.model.EncryptionPolicy;
import ro.uaic.feaa.cloudguard.domain.model.OpenPortsPolicy;
import ro.uaic.feaa.cloudguard.domain.model.RegulatoryFramework;

/** US-02 prin API: cadrul de conformitate citit și scris ca agregat JSON. */
class RegulatoryFrameworkRestControllerTest extends RestApiTestSupport {

    private static final String OPEN_PORTS_POLICY = """
            {"code": "NIS2-NET-002", "title": "Mașinile virtuale expun doar HTTPS",
             "ruleAttribute": "openPorts", "expectedValue": "443",
             "applicableType": "VIRTUAL_MACHINE", "baseSeverity": "LOW"}
            """;

    @Test
    void officerCreatesFrameworkWithPolicies_201() {
        ResponseEntity<String> response = post("/api/frameworks", OFFICER, NIS2_JSON);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getHeaders().getLocation()).hasToString("/api/frameworks/NIS2");
        JsonNode body = json(response);
        assertThat(body.get("obligationLevel").asText()).isEqualTo("MANDATORY");
        JsonNode policy = body.get("policies").get(0);
        assertThat(policy.get("code").asText()).isEqualTo("NIS2-ENC-001");
        assertThat(policy.get("frameworkCode").asText()).isEqualTo("NIS2");
        assertThat(policy.has("framework")).isFalse();
    }

    @Test
    void frameworkIsReadBackIntoEntityClassesByTheRestClient() {
        defineNis2();
        post("/api/frameworks/NIS2/policies", OFFICER, OPEN_PORTS_POLICY);

        RegulatoryFramework framework = rest.exchange("/api/frameworks/NIS2", HttpMethod.GET,
                new HttpEntity<>(headers(null)), RegulatoryFramework.class).getBody();

        assertThat(framework).isNotNull();
        assertThat(framework.getCode()).isEqualTo("NIS2");
        assertThat(framework.getPolicies()).hasSize(2)
                .hasAtLeastOneElementOfType(EncryptionPolicy.class)
                .hasAtLeastOneElementOfType(OpenPortsPolicy.class)
                .allSatisfy(p -> assertThat(p.getFramework()).isSameAs(framework));
    }

    @Test
    void policyIsAddedToExistingFrameworkAndFoundByType() {
        defineNis2();

        ResponseEntity<String> response = post("/api/frameworks/NIS2/policies", OFFICER, OPEN_PORTS_POLICY);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(json(response).get("ruleAttribute").asText()).isEqualTo("openPorts");
        JsonNode vmPolicies = json(get("/api/policies?type=VIRTUAL_MACHINE", null));
        assertThat(vmPolicies).hasSize(1);
        assertThat(vmPolicies.get(0).get("code").asText()).isEqualTo("NIS2-NET-002");
        assertThat(json(get("/api/frameworks", null)).get(0).get("policies")).hasSize(2);
        assertThat(json(get("/api/policies/NIS2-ENC-001", null)).get("baseSeverity").asText()).isEqualTo("HIGH");
    }

    @Test
    void badPolicyCode_400() {
        defineNis2();
        String badCode = OPEN_PORTS_POLICY.replace("NIS2-NET-002", "nis2_net");

        ResponseEntity<String> response = post("/api/frameworks/NIS2/policies", OFFICER, badCode);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(json(response).get("errors").toString()).contains("CADRU-DOMENIU-NNN");
    }

    @Test
    void unknownRuleAttribute_400() {
        defineNis2();
        String unknown = OPEN_PORTS_POLICY.replace("\"openPorts\"", "\"mfaEnabled\"");

        assertThat(post("/api/frameworks/NIS2/policies", OFFICER, unknown).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void duplicateFramework_409_andUnknownFramework_404() {
        defineNis2();

        assertThat(post("/api/frameworks", OFFICER, NIS2_JSON).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(get("/api/frameworks/GDPR", null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(post("/api/frameworks/GDPR/policies", OFFICER, OPEN_PORTS_POLICY).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void resourceOwnerCannotDefineFrameworks_403() {
        assertThat(post("/api/frameworks", OWNER, NIS2_JSON).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }
}
