package ro.uaic.feaa.cloudguard.domain.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;

import ro.uaic.feaa.cloudguard.domain.model.vo.Justification;
import ro.uaic.feaa.cloudguard.domain.model.vo.PortSet;
import ro.uaic.feaa.cloudguard.domain.model.vo.ResourceConfiguration;
import ro.uaic.feaa.cloudguard.support.TestData;

/**
 * Teste unitare pentru maparea JSON declarativă a entităților (Sprint 4), fără Spring și fără bază de date:
 * relațiile ascunse, referințele managed/back, deserializarea polimorfă și value object-urile.
 */
class JsonMappingTest {

    private final ObjectMapper mapper = new ObjectMapper().findAndRegisterModules()
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

    @Test
    void resourceHidesRelationsAndExposesComputedFields() {
        CloudResource resource = TestData.database(Environment.PRODUCTION, false);
        resource.assignPolicy(TestData.encryptionPolicy(Severity.HIGH));

        JsonNode json = mapper.valueToTree(resource);

        assertThat(json.get("externalId").asText()).isEqualTo("db-production");
        assertThat(json.get("resourceType").asText()).isEqualTo("DATABASE");
        assertThat(json.get("configuration").get("encryptionEnabled").asBoolean()).isFalse();
        assertThat(json.get("configuration").get("openPorts").get(0).asInt()).isEqualTo(5432);
        assertThat(json.get("policyCodes").get(0).asText()).isEqualTo("NIS2-ENC-001");
        assertThat(json.get("complianceScore").asInt()).isEqualTo(100);
        assertThat(json.has("team")).isFalse();
        assertThat(json.has("violations")).isFalse();
        assertThat(json.has("production")).isFalse();
    }

    @Test
    void frameworkContainsPoliciesWithoutBackReference() {
        RegulatoryFramework framework = TestData.encryptionPolicy(Severity.HIGH).getFramework();

        JsonNode json = mapper.valueToTree(framework);

        JsonNode policy = json.get("policies").get(0);
        assertThat(json.get("code").asText()).isEqualTo("NIS2");
        assertThat(policy.get("code").asText()).isEqualTo("NIS2-ENC-001");
        assertThat(policy.get("ruleAttribute").asText()).isEqualTo("encryptionEnabled");
        assertThat(policy.get("frameworkCode").asText()).isEqualTo("NIS2");
        assertThat(policy.has("framework")).as("@JsonBackReference nu se serializează").isFalse();
    }

    @Test
    void frameworkJsonIsReadIntoPolymorphicPoliciesWithBackReference() throws Exception {
        String json = """
                {"code": "ISO27001", "name": "ISO/IEC 27001", "obligationLevel": "RECOMMENDED",
                 "policies": [
                   {"code": "ISO-ENC-001", "title": "Criptare", "ruleAttribute": "encryptionEnabled",
                    "expectedValue": "true", "applicableType": "DATABASE", "baseSeverity": "HIGH"},
                   {"code": "ISO-NET-001", "title": "Fără acces public", "ruleAttribute": "publicAccess",
                    "expectedValue": "false", "applicableType": "STORAGE_BUCKET", "baseSeverity": "MEDIUM"},
                   {"code": "ISO-NET-002", "title": "Doar HTTPS", "ruleAttribute": "openPorts",
                    "expectedValue": "443", "applicableType": "VIRTUAL_MACHINE", "baseSeverity": "LOW"}
                 ]}
                """;

        RegulatoryFramework framework = mapper.readValue(json, RegulatoryFramework.class);

        assertThat(framework.getObligationLevel()).isEqualTo(ObligationLevel.RECOMMENDED);
        assertThat(framework.getPolicies()).hasExactlyElementsOfTypes(
                EncryptionPolicy.class, PublicAccessPolicy.class, OpenPortsPolicy.class);
        assertThat(framework.getPolicies()).allSatisfy(p -> assertThat(p.getFramework()).isSameAs(framework));
        assertThat(framework.getPolicies().get(2).getExpectedValue()).isEqualTo("443");
    }

    @Test
    void rootNameIsUsedWhenWrappingIsEnabled() {
        ObjectMapper wrapping = mapper.copy().enable(SerializationFeature.WRAP_ROOT_VALUE);

        JsonNode json = wrapping.valueToTree(TestData.team());

        assertThat(json.get("team").get("name").asText()).isEqualTo("Platform");
    }

    @Test
    void violationEmbedsRiskExceptionAndJustificationAsText() {
        CloudResource resource = TestData.database(Environment.STAGING, false);
        ComplianceViolation violation = new ComplianceViolation(resource, TestData.encryptionPolicy(Severity.HIGH),
                Severity.HIGH, LocalDateTime.of(2026, 12, 1, 9, 0), LocalDateTime.of(2026, 12, 4, 9, 0));
        AppUser owner = new AppUser("emanuel", "emanuel@firma.ro", UserRole.RESOURCE_OWNER, resource.getTeam());
        violation.startReview(owner);
        violation.requestException(owner, Justification.of("Migrarea bazei de date este planificată luna viitoare"),
                LocalDate.of(2027, 1, 31));

        JsonNode json = mapper.valueToTree(violation);

        assertThat(json.get("status").asText()).isEqualTo("UNDER_REVIEW");
        assertThat(json.get("resourceName").asText()).isEqualTo("orders-db");
        assertThat(json.get("policyCode").asText()).isEqualTo("NIS2-ENC-001");
        assertThat(json.get("assignedTo").asText()).isEqualTo("emanuel");
        assertThat(json.get("slaDueAt").asText()).isEqualTo("2026-12-04T09:00:00");
        JsonNode exception = json.get("riskException");
        assertThat(exception.get("status").asText()).isEqualTo("PENDING");
        assertThat(exception.get("justification").asText()).startsWith("Migrarea bazei");
        assertThat(exception.get("validUntil").asText()).isEqualTo("2027-01-31");
        assertThat(exception.has("violation")).isFalse();
        assertThat(json.has("resource")).isFalse();
    }

    @Test
    void resourceConfigurationIsReadFromJson() throws Exception {
        ResourceConfiguration configuration = mapper.readValue(
                "{\"encryptionEnabled\": true, \"publicAccess\": false, \"openPorts\": [443, 22]}",
                ResourceConfiguration.class);

        assertThat(configuration).isEqualTo(new ResourceConfiguration(true, false, PortSet.of(22, 443)));
        assertThat(mapper.writeValueAsString(configuration.getOpenPorts())).isEqualTo("[22,443]");
    }
}
