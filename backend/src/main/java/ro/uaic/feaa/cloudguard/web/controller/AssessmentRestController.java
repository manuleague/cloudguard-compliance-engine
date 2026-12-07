package ro.uaic.feaa.cloudguard.web.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import ro.uaic.feaa.cloudguard.domain.model.AppUser;
import ro.uaic.feaa.cloudguard.service.workflow.ComplianceWorkflowService;
import ro.uaic.feaa.cloudguard.web.dto.AssessmentResponse;
import ro.uaic.feaa.cloudguard.web.support.ActingUser;

/** REST-RPC pentru US-03: rularea unei evaluări de conformitate. */
@RestController
@RequestMapping("/api/assessments")
public class AssessmentRestController {

    @Autowired
    private ComplianceWorkflowService complianceWorkflow;

    @PostMapping
    public AssessmentResponse run(@ActingUser AppUser officer) {
        return AssessmentResponse.from(complianceWorkflow.runAssessment(officer));
    }
}
