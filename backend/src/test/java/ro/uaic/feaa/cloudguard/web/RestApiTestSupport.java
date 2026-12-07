package ro.uaic.feaa.cloudguard.web;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import ro.uaic.feaa.cloudguard.domain.model.AppUser;
import ro.uaic.feaa.cloudguard.domain.model.Team;
import ro.uaic.feaa.cloudguard.domain.model.UserRole;
import ro.uaic.feaa.cloudguard.domain.repository.AppUserRepository;
import ro.uaic.feaa.cloudguard.domain.repository.TeamRepository;
import ro.uaic.feaa.cloudguard.web.support.ActingUserArgumentResolver;

/**
 * Bază pentru testele REST: aplicația pornește pe un port aleator și este apelată prin HTTP
 * cu clientul RestTemplate din Spring Boot (TestRestTemplate). Înaintea fiecărui test baza H2
 * se golește și se creează aceiași utilizatori ca în scenariile din Sprint 1.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
public abstract class RestApiTestSupport {

    protected static final String OWNER = "emanuel";
    protected static final String OTHER_OWNER = "sebastian";
    protected static final String OFFICER = "delia";
    protected static final String AUDITOR = "auditor";

    protected static final String NIS2_JSON = """
            {"code": "NIS2", "name": "Directiva NIS2", "obligationLevel": "MANDATORY",
             "policies": [
               {"code": "NIS2-ENC-001", "title": "Bazele de date trebuie să fie criptate",
                "ruleAttribute": "encryptionEnabled", "expectedValue": "true",
                "applicableType": "DATABASE", "baseSeverity": "HIGH"}
             ]}
            """;

    protected static final String ORDERS_DB_JSON = """
            {"externalId": "aws-rds-orders", "name": "orders-db", "type": "DATABASE",
             "environment": "PRODUCTION", "provider": "AWS",
             "configuration": {"encryptionEnabled": false, "publicAccess": false, "openPorts": [5432]}}
            """;

    @Autowired
    protected TestRestTemplate rest;

    @Autowired
    protected ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private TeamRepository teamRepository;

    @Autowired
    private AppUserRepository userRepository;

    protected Team platform;
    protected Team marketing;

    @BeforeEach
    void resetDatabase() {
        List<String> tables = jdbc.queryForList("select table_name from information_schema.tables "
                + "where table_schema = 'PUBLIC' and table_type = 'BASE TABLE'", String.class);
        jdbc.execute("SET REFERENTIAL_INTEGRITY FALSE");
        tables.forEach(table -> jdbc.execute("TRUNCATE TABLE " + table + " RESTART IDENTITY"));
        jdbc.execute("SET REFERENTIAL_INTEGRITY TRUE");

        platform = teamRepository.save(new Team("Platform"));
        marketing = teamRepository.save(new Team("Marketing"));
        userRepository.save(new AppUser(OWNER, "emanuel@firma.ro", UserRole.RESOURCE_OWNER, platform));
        userRepository.save(new AppUser(OTHER_OWNER, "sebastian@firma.ro", UserRole.RESOURCE_OWNER, marketing));
        userRepository.save(new AppUser(OFFICER, "delia@firma.ro", UserRole.SECURITY_OFFICER, null));
        userRepository.save(new AppUser(AUDITOR, "auditor@firma.ro", UserRole.AUDITOR, null));
    }

    /** Cerere HTTP în numele unui utilizator (antetul X-User); corpul poate fi text JSON sau un obiect. */
    protected ResponseEntity<String> call(HttpMethod method, String url, String user, Object body) {
        return rest.exchange(url, method, new HttpEntity<>(body, headers(user)), String.class);
    }

    protected ResponseEntity<String> get(String url, String user) {
        return call(HttpMethod.GET, url, user, null);
    }

    protected ResponseEntity<String> post(String url, String user, Object body) {
        return call(HttpMethod.POST, url, user, body);
    }

    protected HttpHeaders headers(String user) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setAccept(List.of(MediaType.APPLICATION_JSON));
        if (user != null) {
            headers.set(ActingUserArgumentResolver.HEADER, user);
        }
        return headers;
    }

    protected JsonNode json(ResponseEntity<String> response) {
        try {
            return objectMapper.readTree(response.getBody());
        } catch (Exception e) {
            throw new AssertionError("Răspunsul nu este JSON: " + response.getBody(), e);
        }
    }

    /** Cadrul NIS2 cu politica NIS2-ENC-001, creat prin API. */
    protected void defineNis2() {
        ResponseEntity<String> response = post("/api/frameworks", OFFICER, NIS2_JSON);
        if (!response.getStatusCode().is2xxSuccessful()) {
            throw new AssertionError("Cadrul NIS2 nu s-a creat: " + response.getBody());
        }
    }

    /** Resursa orders-db (necriptată, PRODUCTION) a echipei Platform; întoarce id-ul. */
    protected long registerOrdersDb() {
        ResponseEntity<String> response = post("/api/resources", OWNER, ORDERS_DB_JSON);
        if (!response.getStatusCode().is2xxSuccessful()) {
            throw new AssertionError("Resursa nu s-a creat: " + response.getBody());
        }
        return json(response).get("id").asLong();
    }
}
