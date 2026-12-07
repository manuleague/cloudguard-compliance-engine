package ro.uaic.feaa.cloudguard.web.controller;

import java.net.URI;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import ro.uaic.feaa.cloudguard.domain.model.AppUser;
import ro.uaic.feaa.cloudguard.domain.model.CloudProvider;
import ro.uaic.feaa.cloudguard.domain.model.CloudResource;
import ro.uaic.feaa.cloudguard.domain.model.ComplianceViolation;
import ro.uaic.feaa.cloudguard.domain.model.Environment;
import ro.uaic.feaa.cloudguard.domain.repository.CloudResourceRepository;
import ro.uaic.feaa.cloudguard.domain.repository.ComplianceViolationRepository;
import ro.uaic.feaa.cloudguard.service.workflow.NewResource;
import ro.uaic.feaa.cloudguard.service.workflow.NotFoundException;
import ro.uaic.feaa.cloudguard.service.workflow.ResourceWorkflowService;
import ro.uaic.feaa.cloudguard.web.support.ActingUser;

/**
 * Resursa REST „resurse cloud”: citirile vin din repository (RESTful resource service),
 * modificările trec prin ResourceWorkflowService (US-01, FR-02, US-02).
 */
@RestController
@RequestMapping("/api/resources")
public class CloudResourceRestController {

    @Autowired
    private CloudResourceRepository resourceRepository;

    @Autowired
    private ComplianceViolationRepository violationRepository;

    @Autowired
    private ResourceWorkflowService resourceWorkflow;

    /** Toate resursele, cu filtre opționale: ?environment=PRODUCTION&provider=AWS&team=Platform */
    @GetMapping
    public List<CloudResource> findAll(@RequestParam(required = false) Environment environment,
                                       @RequestParam(required = false) CloudProvider provider,
                                       @RequestParam(required = false) String team) {
        return resourceRepository.findAll(Sort.by("id")).stream()
                .filter(r -> environment == null || r.getEnvironment() == environment)
                .filter(r -> provider == null || r.getProvider() == provider)
                .filter(r -> team == null || r.getTeam().getName().equalsIgnoreCase(team))
                .toList();
    }

    @GetMapping("/{id}")
    public CloudResource findById(@PathVariable Long id) {
        return load(id);
    }

    @GetMapping("/{id}/violations")
    public List<ComplianceViolation> violationsOf(@PathVariable Long id) {
        load(id);
        return violationRepository.findByResourceIdOrderByDetectedAtDesc(id);
    }

    /** US-01: resursa se adaugă în echipa utilizatorului care face cererea. */
    @PostMapping
    public ResponseEntity<CloudResource> register(@ActingUser AppUser owner, @RequestBody NewResource data) {
        CloudResource saved = resourceWorkflow.registerResource(owner, data);
        return ResponseEntity.created(URI.create("/api/resources/" + saved.getId())).body(saved);
    }

    /** FR-02: externalId nu se schimbă; se ia din resursa existentă, nu din corpul cererii. */
    @PutMapping("/{id}")
    public CloudResource update(@ActingUser AppUser owner, @PathVariable Long id, @RequestBody NewResource data) {
        CloudResource existing = load(id);
        NewResource change = new NewResource(existing.getExternalId(), data.name(), data.type(),
                data.environment(), data.provider(), data.configuration());
        return resourceWorkflow.updateResource(owner, change);
    }

    /** FR-02: doar resursele fără încălcări se pot șterge. */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@ActingUser AppUser owner, @PathVariable Long id) {
        resourceWorkflow.deleteResource(owner, load(id).getExternalId());
        return ResponseEntity.noContent().build();
    }

    /** US-02: asocierea unei politici cu resursa (ofițerul de securitate). */
    @PutMapping("/{id}/policies/{policyCode}")
    public CloudResource assignPolicy(@ActingUser AppUser officer, @PathVariable Long id,
                                      @PathVariable String policyCode) {
        return resourceWorkflow.assignPolicy(officer, load(id).getExternalId(), policyCode);
    }

    private CloudResource load(Long id) {
        return resourceRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Resursa #" + id + " nu există"));
    }
}
