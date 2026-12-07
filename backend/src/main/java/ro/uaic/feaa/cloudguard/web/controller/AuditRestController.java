package ro.uaic.feaa.cloudguard.web.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import ro.uaic.feaa.cloudguard.domain.model.AppUser;
import ro.uaic.feaa.cloudguard.domain.model.AuditLog;
import ro.uaic.feaa.cloudguard.service.audit.AuditService;
import ro.uaic.feaa.cloudguard.web.support.ActingUser;

/** US-05: jurnalul de audit, doar pentru citire (AUDITOR sau SECURITY_OFFICER). */
@RestController
@RequestMapping("/api/audit")
public class AuditRestController {

    @Autowired
    private AuditService auditService;

    @GetMapping
    public List<AuditLog> findAll(@ActingUser AppUser reader) {
        return auditService.findAll(reader);
    }

    /** Istoricul unei entități, ex. /api/audit/ComplianceViolation/7 */
    @GetMapping("/{entityType}/{entityId}")
    public List<AuditLog> historyOf(@ActingUser AppUser reader, @PathVariable String entityType,
                                    @PathVariable Long entityId) {
        return auditService.historyOf(reader, entityType, entityId);
    }
}
