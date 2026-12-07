package ro.uaic.feaa.cloudguard.web.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import ro.uaic.feaa.cloudguard.domain.model.AppUser;
import ro.uaic.feaa.cloudguard.domain.model.ComplianceViolation;
import ro.uaic.feaa.cloudguard.domain.model.Severity;
import ro.uaic.feaa.cloudguard.domain.model.ViolationStatus;
import ro.uaic.feaa.cloudguard.domain.repository.ComplianceViolationRepository;
import ro.uaic.feaa.cloudguard.service.workflow.ComplianceWorkflowService;
import ro.uaic.feaa.cloudguard.service.workflow.NotFoundException;
import ro.uaic.feaa.cloudguard.web.dto.JustificationRequest;
import ro.uaic.feaa.cloudguard.web.dto.RiskExceptionRequest;
import ro.uaic.feaa.cloudguard.web.support.ActingUser;

/**
 * Încălcările: citire din repository (RESTful) și operațiile fluxului de lucru ca REST-RPC
 * (diagrama de activitate: OPEN -> UNDER_REVIEW -> RESOLVED / RISK_ACCEPTED).
 */
@RestController
@RequestMapping("/api/violations")
public class ComplianceViolationRestController {

    @Autowired
    private ComplianceViolationRepository violationRepository;

    @Autowired
    private ComplianceWorkflowService complianceWorkflow;

    /** Filtre opționale: ?status=OPEN&severity=CRITICAL */
    @GetMapping
    public List<ComplianceViolation> findAll(@RequestParam(required = false) ViolationStatus status,
                                             @RequestParam(required = false) Severity severity) {
        List<ComplianceViolation> violations = status == null
                ? violationRepository.findAllByOrderByDetectedAtDescIdDesc()
                : violationRepository.findByStatusIn(List.of(status));
        return violations.stream().filter(v -> severity == null || v.getSeverity() == severity).toList();
    }

    @GetMapping("/{id}")
    public ComplianceViolation findById(@PathVariable Long id) {
        return violationRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Încălcarea #" + id + " nu există"));
    }

    /** Încălcările active cu termenul SLA depășit (ofițer sau auditor). */
    @GetMapping("/overdue")
    public List<ComplianceViolation> overdue(@ActingUser AppUser reader) {
        return complianceWorkflow.findOverdueViolations(reader);
    }

    /** OPEN -> UNDER_REVIEW */
    @PostMapping("/{id}/review")
    public ComplianceViolation startReview(@ActingUser AppUser user, @PathVariable Long id) {
        return complianceWorkflow.startReview(user, id);
    }

    /** US-04: UNDER_REVIEW -> RESOLVED */
    @PostMapping("/{id}/resolve")
    public ComplianceViolation resolve(@ActingUser AppUser owner, @PathVariable Long id,
                                       @RequestBody JustificationRequest request) {
        return complianceWorkflow.resolve(owner, id, request.justification());
    }

    /** FR-07: cererea unei excepții de risc. Răspunsul este încălcarea, cu excepția în interior. */
    @PostMapping("/{id}/risk-exception")
    public ComplianceViolation requestRiskException(@ActingUser AppUser owner, @PathVariable Long id,
                                                    @RequestBody RiskExceptionRequest request) {
        complianceWorkflow.requestRiskException(owner, id, request.justification(), request.validUntil());
        return findById(id);
    }

    /** FR-07: aprobare -> RISK_ACCEPTED */
    @PostMapping("/{id}/risk-exception/approve")
    public ComplianceViolation approveRiskException(@ActingUser AppUser officer, @PathVariable Long id) {
        return complianceWorkflow.approveRiskException(officer, id);
    }

    /** FR-07: respingere; încălcarea rămâne UNDER_REVIEW. */
    @PostMapping("/{id}/risk-exception/reject")
    public ComplianceViolation rejectRiskException(@ActingUser AppUser officer, @PathVariable Long id) {
        return complianceWorkflow.rejectRiskException(officer, id);
    }
}
