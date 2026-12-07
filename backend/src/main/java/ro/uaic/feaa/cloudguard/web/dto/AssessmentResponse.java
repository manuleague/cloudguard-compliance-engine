package ro.uaic.feaa.cloudguard.web.dto;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import com.fasterxml.jackson.annotation.JsonRootName;

import ro.uaic.feaa.cloudguard.domain.model.ComplianceViolation;
import ro.uaic.feaa.cloudguard.service.workflow.AssessmentResult;

/** Răspunsul POST /api/assessments (US-03): câte verificări s-au făcut și ce încălcări noi au apărut. */
@JsonRootName("assessment")
@JsonPropertyOrder({"resourcesChecked", "checksPerformed", "newViolationCount", "newViolations"})
public record AssessmentResponse(int resourcesChecked,
                                 int checksPerformed,
                                 int newViolationCount,
                                 List<ComplianceViolation> newViolations) {

    public static AssessmentResponse from(AssessmentResult result) {
        return new AssessmentResponse(result.resourcesChecked(), result.checksPerformed(),
                result.newViolations().size(), result.newViolations());
    }
}
