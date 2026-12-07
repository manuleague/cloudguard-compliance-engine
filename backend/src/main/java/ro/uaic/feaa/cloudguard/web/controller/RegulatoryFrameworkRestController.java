package ro.uaic.feaa.cloudguard.web.controller;

import java.net.URI;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import ro.uaic.feaa.cloudguard.domain.model.AppUser;
import ro.uaic.feaa.cloudguard.domain.model.RegulatoryFramework;
import ro.uaic.feaa.cloudguard.domain.model.SecurityPolicy;
import ro.uaic.feaa.cloudguard.domain.repository.RegulatoryFrameworkRepository;
import ro.uaic.feaa.cloudguard.service.workflow.NewPolicy;
import ro.uaic.feaa.cloudguard.service.workflow.NotFoundException;
import ro.uaic.feaa.cloudguard.service.workflow.ResourceWorkflowService;
import ro.uaic.feaa.cloudguard.web.support.ActingUser;

/**
 * Resursa REST „cadre de conformitate”. Agregatul se citește și se scrie întreg:
 * cadrul conține politicile (JSON @JsonManagedReference / @JsonBackReference).
 * Politicile din JSON sunt deserializate polimorf după „ruleAttribute”.
 */
@RestController
@RequestMapping("/api/frameworks")
public class RegulatoryFrameworkRestController {

    @Autowired
    private RegulatoryFrameworkRepository frameworkRepository;

    @Autowired
    private ResourceWorkflowService resourceWorkflow;

    @GetMapping
    public List<RegulatoryFramework> findAll() {
        return frameworkRepository.findAllWithPolicies();
    }

    @GetMapping("/{code}")
    public RegulatoryFramework findByCode(@PathVariable String code) {
        return load(code);
    }

    /** US-02: ofițerul definește un cadru, opțional împreună cu politicile lui. */
    @PostMapping
    public ResponseEntity<RegulatoryFramework> create(@ActingUser AppUser officer,
                                                      @RequestBody RegulatoryFramework draft) {
        List<NewPolicy> policies = draft.getPolicies().stream().map(RegulatoryFrameworkRestController::toNewPolicy).toList();
        RegulatoryFramework saved = resourceWorkflow.defineFramework(officer, draft.getCode(), draft.getName(),
                draft.getObligationLevel(), policies);
        return ResponseEntity.created(URI.create("/api/frameworks/" + saved.getCode())).body(saved);
    }

    /** US-02: o politică nouă într-un cadru existent. */
    @PostMapping("/{code}/policies")
    public ResponseEntity<SecurityPolicy> addPolicy(@ActingUser AppUser officer, @PathVariable String code,
                                                    @RequestBody SecurityPolicy draft) {
        SecurityPolicy saved = resourceWorkflow.definePolicy(officer, code, toNewPolicy(draft));
        return ResponseEntity.created(URI.create("/api/policies/" + saved.getCode())).body(saved);
    }

    private static NewPolicy toNewPolicy(SecurityPolicy draft) {
        return new NewPolicy(draft.getCode(), draft.getTitle(), draft.getBaseSeverity(), draft.getApplicableType(),
                draft.getRuleAttribute(), draft.getExpectedValue());
    }

    private RegulatoryFramework load(String code) {
        return frameworkRepository.findByCodeWithPolicies(code)
                .orElseThrow(() -> new NotFoundException("Cadrul " + code + " nu există"));
    }
}
