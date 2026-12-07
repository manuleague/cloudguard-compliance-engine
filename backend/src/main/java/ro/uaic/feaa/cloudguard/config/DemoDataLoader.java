package ro.uaic.feaa.cloudguard.config;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import ro.uaic.feaa.cloudguard.domain.model.AppUser;
import ro.uaic.feaa.cloudguard.domain.model.CloudProvider;
import ro.uaic.feaa.cloudguard.domain.model.Environment;
import ro.uaic.feaa.cloudguard.domain.model.ObligationLevel;
import ro.uaic.feaa.cloudguard.domain.model.ResourceType;
import ro.uaic.feaa.cloudguard.domain.model.Severity;
import ro.uaic.feaa.cloudguard.domain.model.Team;
import ro.uaic.feaa.cloudguard.domain.model.UserRole;
import ro.uaic.feaa.cloudguard.domain.model.vo.PortSet;
import ro.uaic.feaa.cloudguard.domain.model.vo.ResourceConfiguration;
import ro.uaic.feaa.cloudguard.domain.repository.AppUserRepository;
import ro.uaic.feaa.cloudguard.domain.repository.TeamRepository;
import ro.uaic.feaa.cloudguard.service.workflow.NewPolicy;
import ro.uaic.feaa.cloudguard.service.workflow.NewResource;
import ro.uaic.feaa.cloudguard.service.workflow.ResourceWorkflowService;

/**
 * Date de pornire pentru încercarea API-ului (profilul „demo”): două echipe, trei utilizatori,
 * cadrul NIS2 cu trei politici și trei resurse. Rulează doar dacă nu există încă echipe.
 *
 * <pre>mvn spring-boot:run -Dspring-boot.run.profiles=demo</pre>
 */
@Component
@Profile("demo")
public class DemoDataLoader implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataLoader.class);

    private final TeamRepository teamRepository;
    private final AppUserRepository userRepository;
    private final ResourceWorkflowService resourceWorkflow;

    public DemoDataLoader(TeamRepository teamRepository, AppUserRepository userRepository,
                          ResourceWorkflowService resourceWorkflow) {
        this.teamRepository = teamRepository;
        this.userRepository = userRepository;
        this.resourceWorkflow = resourceWorkflow;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (teamRepository.count() > 0) {
            log.info("Datele demo există deja; nu se adaugă nimic.");
            return;
        }
        Team platform = teamRepository.save(new Team("Platform"));
        teamRepository.save(new Team("Marketing"));
        AppUser owner = userRepository.save(new AppUser("emanuel", "emanuel@firma.ro", UserRole.RESOURCE_OWNER, platform));
        AppUser officer = userRepository.save(new AppUser("delia", "delia@firma.ro", UserRole.SECURITY_OFFICER, null));
        userRepository.save(new AppUser("auditor", "auditor@firma.ro", UserRole.AUDITOR, null));

        resourceWorkflow.defineFramework(officer, "NIS2", "Directiva NIS2", ObligationLevel.MANDATORY, List.of(
                new NewPolicy("NIS2-ENC-001", "Bazele de date trebuie să fie criptate", Severity.HIGH,
                        ResourceType.DATABASE, ResourceConfiguration.ENCRYPTION_ENABLED, "true"),
                new NewPolicy("NIS2-NET-001", "Bucket-urile nu au acces public", Severity.MEDIUM,
                        ResourceType.STORAGE_BUCKET, ResourceConfiguration.PUBLIC_ACCESS, "false"),
                new NewPolicy("NIS2-NET-002", "Mașinile virtuale expun doar HTTPS", Severity.LOW,
                        ResourceType.VIRTUAL_MACHINE, ResourceConfiguration.OPEN_PORTS, "443")));

        resourceWorkflow.registerResource(owner, new NewResource("aws-rds-orders", "orders-db", ResourceType.DATABASE,
                Environment.PRODUCTION, CloudProvider.AWS, new ResourceConfiguration(false, false, PortSet.of(5432))));
        resourceWorkflow.registerResource(owner, new NewResource("gcs-reports", "reports-bucket",
                ResourceType.STORAGE_BUCKET, Environment.STAGING, CloudProvider.GCP,
                new ResourceConfiguration(true, true, PortSet.empty())));
        resourceWorkflow.registerResource(owner, new NewResource("azure-vm-api", "api-vm", ResourceType.VIRTUAL_MACHINE,
                Environment.DEVELOPMENT, CloudProvider.AZURE, new ResourceConfiguration(true, false, PortSet.of(22, 443))));
        resourceWorkflow.assignPolicy(officer, "aws-rds-orders", "NIS2-ENC-001");
        resourceWorkflow.assignPolicy(officer, "gcs-reports", "NIS2-NET-001");
        resourceWorkflow.assignPolicy(officer, "azure-vm-api", "NIS2-NET-002");
        log.info("Date demo încărcate: utilizatorii emanuel (RESOURCE_OWNER), delia (SECURITY_OFFICER), auditor (AUDITOR).");
    }
}
