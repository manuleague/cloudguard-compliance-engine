# CloudGuard & Compliance Engine

Aplicație web multi-tier care verifică dacă resursele cloud ale unei organizații respectă
politicile de securitate definite în cadre de conformitate (lege, standard sau regulament intern).

Stack: Java 17 · Spring Boot 3 · Spring Data JPA · PostgreSQL · React 19 · TypeScript · Vite.

## Structura

```
backend/    aplicația Spring Boot (domeniu, servicii de business, teste)
frontend/   interfața React (consumatori REST, controllere, pagini, teste)
docs/       documentele de sprint și diagramele
```

## Rulare

```bash
docker compose up -d          # pornește PostgreSQL pe localhost:5432
cd backend
mvn spring-boot:run           # pornește aplicația
mvn test                      # rulează testele (folosesc H2 în memorie, nu au nevoie de PostgreSQL)
```

Cu date de încercare (echipe, utilizatori, cadrul NIS2 și trei resurse):

```bash
mvn spring-boot:run -Dspring-boot.run.profiles=demo
```

API-ul pornește pe `http://localhost:8080/api`. Exemple de cereri: `docs/api.http`.

Interfața web (Node.js 22.12 sau mai nou), într-un al doilea terminal:

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173, cu proxy pentru /api către localhost:8080
```

Utilizatori demo: `emanuel` (administrator de resurse), `delia` (ofițer de securitate), `auditor`.
Autentificarea cere doar numele de utilizator, fără parolă (vezi „Identitatea utilizatorului”).

## Sprint 2 — implementarea modelului de business

Pachetul de bază: `ro.uaic.feaa.cloudguard`

| Livrabil | Unde se află |
| --- | --- |
| Clasa de configurare Spring | `config/AppConfig` |
| Entități și relații | `domain/model` |
| Value objects (inclusiv enum-uri și tipul propriu `PortSet`) | `domain/model`, `domain/model/vo` |
| Servicii de suport: repository-uri | `domain/repository` |
| Servicii de suport: factory-uri pentru agregate | `domain/factory` |
| Servicii de workflow (use case) | `service/workflow` |
| Serviciu de validare | `service/validation` |
| Servicii de calcul (câmpuri și vederi) | `service/computation` |
| Serviciu de audit | `service/audit` |
| Teste JUnit | `src/test/java/...` |

### Agregate

| Agregat | Root entity | Componente |
| --- | --- | --- |
| Resursă cloud | `CloudResource` | `ResourceConfiguration` (VO), `PortSet` (VO custom data type) |
| Cadru de conformitate | `RegulatoryFramework` | `SecurityPolicy` (entitate) |
| Încălcare | `ComplianceViolation` | `RiskException` (entitate), `Justification` (VO) |

Entități de suport: `Team`, `AppUser`, `AuditLog`.

### Reguli de business → cod

| Regulă | Implementare |
| --- | --- |
| V1–V5 (validare pe câmpuri) | adnotări Jakarta Validation în entități și VO, rulate de `ValidationService.validate` |
| V2 unicitate externalId | `ValidationService.checkUniqueExternalId` + constrângere UNIQUE |
| A1 o singură încălcare activă | `ValidationService.checkNoActiveViolation`, apelată din `ComplianceViolationFactory` |
| A2 tranzițiile de status | metodele din `ComplianceViolation` + `ViolationStatus.canMoveTo` |
| A3 aprobarea excepției | `RiskException.approve` / `reject` (doar SECURITY_OFFICER, alt utilizator decât solicitantul) |
| C1 severitatea | `ComplianceComputationService.computeSeverity` |
| C2 termenul SLA | `ComplianceComputationService.computeSlaDueAt` |
| C3 timpul de rezolvare | câmpul calculat `ComplianceViolation.timeToResolveHours()` |
| C4 scorul de conformitate | câmpul calculat `CloudResource.complianceScore()` |
| C5 vederea pe echipă | `ComplianceViewService` → `TeamComplianceView` |

### Workflow-uri (user stories)

| User story | Metodă |
| --- | --- |
| US-01 adăugare resursă | `ResourceWorkflowService.registerResource` |
| FR-02 modificare / ștergere resursă | `ResourceWorkflowService.updateResource`, `deleteResource` |
| US-02 definire și asociere politică | `ResourceWorkflowService.definePolicy`, `assignPolicy` |
| US-03 evaluare de conformitate | `ComplianceWorkflowService.runAssessment` |
| US-04 rezolvare încălcare | `ComplianceWorkflowService.startReview`, `resolve` |
| FR-07 excepție de risc | `ComplianceWorkflowService.requestRiskException`, `approveRiskException`, `rejectRiskException` |
| US-05 jurnal de audit | `AuditService.findAll`, `historyOf` |

Maparea JPA folosește exact tabelele și coloanele din diagrama SQL a documentului Sprint 1 (`docs/`).

## Sprint 3 — modelul de persistență (JPA)

| Livrabil | Unde se află |
| --- | --- |
| Entități `@Entity` | `domain/model` |
| Moștenire `@Inheritance` (SINGLE_TABLE) | `SecurityPolicy` (abstractă) → `EncryptionPolicy`, `PublicAccessPolicy`, `OpenPortsPolicy`; coloana discriminator este `rule_attribute` |
| Value objects `@Enumerated`, `@Convert`, `@Embeddable` | enum-urile din `domain/model`; `PortSetConverter`, `ResourceConfiguration`, `Justification` în `domain/model/vo` |
| Relațiile agregatelor (`mappedBy`, `fetch`, `cascade = ALL`, `orphanRemoval`) | `RegulatoryFramework.policies`, `ComplianceViolation.riskException`; `removePolicy` demonstrează `orphanRemoval` |
| Repository-uri Spring `JpaRepository` cu operații personalizate | `domain/repository` (interogări derivate și `@Query`) |
| (Bonus) interfață CRUD proprie + implementare cu `EntityManager` | `IRepository`, `TeamCrudRepository`, `domain/repository/jpa/TeamRepositoryJPA` |
| Reguli de calcul și de audit cu `@EntityListeners` | `*EntityListener` din `domain/model` |
| Teste noi pentru repository-uri | `src/test/java/.../domain/repository`, `.../domain/model/EntityListenersTest` |
| Teste actualizate pentru serviciile de business | `ComplianceViewServiceTest`, `ComplianceWorkflowServiceTest`, `ValidationServiceTest` |

### Interogări personalizate

| Repository | Metodă | Folosită de |
| --- | --- | --- |
| `ComplianceViolationRepository` | `findOverdue` (`@Query`, termen SLA depășit) | `ComplianceWorkflowService.findOverdueViolations` |
| `ComplianceViolationRepository` | `findForTeam` (`@Query`, o singură interogare pe echipă) | `ComplianceViewService` (vederea C5) |
| `CloudResourceRepository` | `findUnencrypted`, `findWithViolationsIn` (`@Query`), `findByTeamName`, `findByEnvironment`, `findByProvider` | teste |
| `RegulatoryFrameworkRepository` | `findByCodeWithPolicies` (`join fetch`), `findByObligationLevel` | teste |
| `SecurityPolicyRepository` | `findByApplicableType`, `findByFrameworkCode` (polimorfe) | teste |
| `AppUserRepository`, `TeamRepository` | `findByRole`, `findByEmail`, `findByNameContainingIgnoreCase` | teste |

### Reguli aplicate prin `@EntityListeners`

| Listener | Callback | Regula |
| --- | --- | --- |
| `ComplianceViolationEntityListener` | `@PrePersist` | C2 de rezervă: dacă termenul SLA lipsește, se calculează din severitate |
| `ComplianceViolationEntityListener` | `@PrePersist`, `@PreUpdate` | A2 la nivel de bază de date: RESOLVED cere moment și justificare; rezolvarea nu poate fi înaintea detectării |
| `ComplianceViolationEntityListener` | `@PreRemove` | încălcările nu se șterg (trasabilitate) |
| `CloudResourceEntityListener` | `@PrePersist`, `@PreUpdate` | numele și ID-ul extern se curăță de spații |
| `CloudResourceEntityListener` | `@PreRemove` | o resursă cu încălcări nu se șterge |
| `AppUserEntityListener` | `@PrePersist`, `@PreUpdate` | e-mailul se salvează cu litere mici |
| `AuditLogEntityListener` | `@PreUpdate`, `@PreRemove` | jurnalul de audit este imutabil (NFR-02) |

Jurnalul de audit nu poate fi modificat din aplicație: `AuditLog` este `@Immutable`,
iar `AuditLogRepository` expune doar salvare și citire.

## Sprint 4 — servicii RESTful

| Livrabil | Unde se află |
| --- | --- |
| Clasa principală `@SpringBootApplication` | `CloudGuardApplication` |
| Servicii REST `@RestController` + `@RequestMapping` | `web/controller` (8 controllere) |
| Repository-uri `@Autowired` în controllere (RESTful resource services) | citirile din fiecare controller |
| Servicii de workflow `@Autowired` în controllere (REST-RPC, opțional) | acțiunile POST din `ComplianceViolationRestController`, `AssessmentRestController` |
| Entități `@Entity` adnotate `@Json...` (DTO) | `domain/model`, `domain/model/vo` |
| DTO-uri pentru cererile care nu sunt entități | `web/dto`, plus `NewResource` și `NewPolicy` din `service/workflow` |
| Configurare | `src/main/resources/application.properties` |
| Teste JUnit REST cu clientul RestTemplate din Spring Boot | `src/test/java/.../web` |
| Teste pentru maparea JSON | `src/test/java/.../domain/model/JsonMappingTest` |

### Maparea JSON a entităților

| Adnotare | Unde | De ce |
| --- | --- | --- |
| `@JsonRootName` | toate entitățile (`resource`, `framework`, `policy`, `violation`, …) | numele obiectului când se activează `WRAP_ROOT_VALUE` |
| `@JsonIgnoreProperties` | `Team`, `CloudResource`, `ComplianceViolation` | relațiile mari sau ciclice nu se serializează |
| `@JsonProperty` | constructori `@JsonCreator`, câmpuri calculate | `complianceScore` (C4), `timeToResolveHours` (C3), `teamId`, `policyCodes`, `resourceName`, `assignedTo` |
| `@JsonManagedReference` / `@JsonBackReference` | `RegulatoryFramework.policies` ↔ `SecurityPolicy.framework`; `ComplianceViolation.riskException` ↔ `RiskException.violation` | agregatul se scrie întreg, fără cicluri |
| `@JsonTypeInfo` + `@JsonSubTypes` | `SecurityPolicy` | „ruleAttribute” alege subclasa la citire (aceeași valoare ca discriminatorul JPA) |
| `@JsonValue` / `@JsonCreator` | `PortSet` (listă `[22, 443]`), `Justification` (text) | value object-urile apar ca valori simple |

### Identitatea utilizatorului

Fiecare operație care schimbă date primește antetul `X-User` cu numele de utilizator
(ex. `X-User: delia`). `ActingUserArgumentResolver` îl transformă în `AppUser`, iar regulile de rol
rămân în serviciile de business. Modulul Spring Security (opțional în cerințe) nu este inclus încă.

### Coduri HTTP

| Situație | Cod |
| --- | --- |
| creare reușită | 201 + antet `Location` |
| ștergere reușită | 204 |
| validare V1–V5 eșuată, JSON invalid | 400 (cu lista `errors`) |
| lipsește `X-User` sau utilizatorul nu există | 401 |
| rol nepermis sau resursa altei echipe | 403 |
| entitate inexistentă | 404 |
| regulă de business încălcată (A1–A3, duplicat) | 409 |

### Endpoint-uri

| Metodă și cale | Rol cerut | Ce face |
| --- | --- | --- |
| `GET /api/teams`, `GET /api/teams/{id}` | – | echipele |
| `POST /api/teams` | SECURITY_OFFICER | echipă nouă |
| `GET /api/teams/compliance`, `GET /api/teams/{id}/compliance` | – | vederea C5 |
| `GET /api/users[?role=]`, `GET /api/users/{id}`, `GET /api/users/me` | – | utilizatorii |
| `POST /api/users` | SECURITY_OFFICER | utilizator nou |
| `GET /api/resources[?environment=&provider=&team=]`, `GET /api/resources/{id}` | – | resursele, cu scorul C4 |
| `GET /api/resources/{id}/violations` | – | încălcările resursei |
| `POST /api/resources`, `PUT /api/resources/{id}`, `DELETE /api/resources/{id}` | RESOURCE_OWNER | US-01, FR-02 |
| `PUT /api/resources/{id}/policies/{policyCode}` | SECURITY_OFFICER | US-02 asociere politică |
| `GET /api/frameworks`, `GET /api/frameworks/{code}` | – | cadrele cu politicile lor |
| `POST /api/frameworks`, `POST /api/frameworks/{code}/policies` | SECURITY_OFFICER | US-02 |
| `GET /api/policies[?type=]`, `GET /api/policies/{code}` | – | politicile |
| `POST /api/assessments` | SECURITY_OFFICER | US-03 evaluare |
| `GET /api/violations[?status=&severity=]`, `GET /api/violations/{id}` | – | încălcările |
| `GET /api/violations/overdue` | SECURITY_OFFICER, AUDITOR | termen SLA depășit |
| `POST /api/violations/{id}/review` | RESOURCE_OWNER, SECURITY_OFFICER | OPEN → UNDER_REVIEW |
| `POST /api/violations/{id}/resolve` | RESOURCE_OWNER | US-04 |
| `POST /api/violations/{id}/risk-exception` | RESOURCE_OWNER | FR-07 cerere |
| `POST /api/violations/{id}/risk-exception/approve` / `reject` | SECURITY_OFFICER | FR-07 decizie (A3) |
| `GET /api/audit`, `GET /api/audit/{entityType}/{entityId}` | AUDITOR, SECURITY_OFFICER | US-05 |

`spring.jpa.open-in-view` este acum `true`: contextul de persistență rămâne deschis pe durata
cererii, ca utilizatorul din `X-User` să fie aceeași entitate în serviciile de workflow și ca
relațiile LAZY să se poată citi la serializarea JSON.

## Sprint 5 — interfața web (Presentation Layer)

| Livrabil | Unde se află |
| --- | --- |
| Consumatori REST (câte unul pentru fiecare controller din backend) | `frontend/src/api/consumers.ts`, peste `httpClient.ts` (antetul `X-User`, JSON, erori) |
| Modelul DTO pe client | `frontend/src/model/dto.ts`; etichete în `labels.ts`, validări și drepturi în `rules.ts` |
| Controllere UIX | `frontend/src/controllers`: câte un hook pentru fiecare pagină, sesiunea, `useLoader` și `useAction` |
| Vederi (pagini) | `frontend/src/views` |
| Controale vizuale reutilizabile | `frontend/src/components` |
| Data binding | formulare cu componente controlate (`value` + `onChange`) |
| Rutare | `frontend/src/routes.tsx` (React Router); filtrele stau în adresă |
| Teste unitare | `frontend/tests/unit` (Vitest, Testing Library) |
| Teste funcționale Selenium | `frontend/tests/e2e` (Chrome, backend și bază de date reale) |

Drumul unei acțiuni: vedere → controller → consumator REST → API → controllerul reîncarcă datele → vedere.
Regulile din `rules.ts` ascund acțiunile nepermise și arată erorile înainte de trimitere; backendul le verifică
din nou pe toate.

### Pagini

| Adresă | Ce face | Cine |
| --- | --- | --- |
| `/login` | alegerea utilizatorului | toți |
| `/` | panoul: scor pe echipă (C5), încălcări după severitate; rularea evaluării (US-03) | toți; evaluarea: ofițer |
| `/resources`, `/resources/:id` | lista cu filtre și detaliile; asocierea politicilor (US-02) | toți; asocierea: ofițer |
| `/resources/new`, `/resources/:id/edit` | adăugare, modificare; ștergerea este în detalii (US-01, FR-02) | administratorul echipei |
| `/violations`, `/violations/:id` | lista cu filtre; analiză, rezolvare, excepție de risc (US-04, FR-07) | după rol și status |
| `/frameworks` | cadre și politici (US-02) | toți; definirea: ofițer |
| `/organization` | echipe și utilizatori | toți; crearea: ofițer |
| `/audit` | jurnalul de audit (US-05) | auditor, ofițer |

### Testare

```bash
cd frontend
npm test                      # teste unitare, fără backend
npm run build                 # verificarea tipurilor și pachetul de producție (dist/)
npm run test:e2e              # Selenium; cere Chrome și backendul pornit cu profilul demo
```

Testele Selenium pornesc singure frontend-ul, dar **scriu în baza de date a backendului** (resurse, echipe,
utilizatori cu nume unice). Pentru alt backend: variabila `API_URL`. Pentru a vedea browserul: `HEADED=1`.
