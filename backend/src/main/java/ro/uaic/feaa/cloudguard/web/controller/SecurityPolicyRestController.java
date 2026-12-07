package ro.uaic.feaa.cloudguard.web.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import ro.uaic.feaa.cloudguard.domain.model.ResourceType;
import ro.uaic.feaa.cloudguard.domain.model.SecurityPolicy;
import ro.uaic.feaa.cloudguard.domain.repository.SecurityPolicyRepository;
import ro.uaic.feaa.cloudguard.service.workflow.NotFoundException;

/** Căutarea politicilor (doar citire; politicile se creează prin cadrul lor). */
@RestController
@RequestMapping("/api/policies")
public class SecurityPolicyRestController {

    @Autowired
    private SecurityPolicyRepository policyRepository;

    /** Toate politicile sau doar cele pentru un tip de resursă: ?type=DATABASE */
    @GetMapping
    public List<SecurityPolicy> findAll(@RequestParam(required = false) ResourceType type) {
        return type == null ? policyRepository.findAll(Sort.by("code")) : policyRepository.findByApplicableType(type);
    }

    @GetMapping("/{code}")
    public SecurityPolicy findByCode(@PathVariable String code) {
        return policyRepository.findByCode(code)
                .orElseThrow(() -> new NotFoundException("Politica " + code + " nu există"));
    }
}
