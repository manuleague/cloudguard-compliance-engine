package ro.uaic.feaa.cloudguard.web.controller;

import java.net.URI;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import ro.uaic.feaa.cloudguard.domain.model.AppUser;
import ro.uaic.feaa.cloudguard.domain.model.BusinessRuleException;
import ro.uaic.feaa.cloudguard.domain.model.Team;
import ro.uaic.feaa.cloudguard.domain.model.UserRole;
import ro.uaic.feaa.cloudguard.domain.repository.TeamRepository;
import ro.uaic.feaa.cloudguard.service.computation.ComplianceViewService;
import ro.uaic.feaa.cloudguard.service.computation.TeamComplianceView;
import ro.uaic.feaa.cloudguard.service.validation.ValidationService;
import ro.uaic.feaa.cloudguard.service.workflow.NotFoundException;
import ro.uaic.feaa.cloudguard.web.support.ActingUser;

/** Resursa REST „echipe” și vederea de conformitate pe echipă (C5). */
@RestController
@RequestMapping("/api/teams")
public class TeamRestController {

    @Autowired
    private TeamRepository teamRepository;

    @Autowired
    private ComplianceViewService complianceViewService;

    @Autowired
    private ValidationService validationService;

    @GetMapping
    public List<Team> findAll() {
        return teamRepository.findAll(Sort.by("name"));
    }

    @GetMapping("/{id}")
    public Team findById(@PathVariable Long id) {
        return load(id);
    }

    /** Echipele noi le creează ofițerul de securitate. */
    @PostMapping
    public ResponseEntity<Team> create(@ActingUser AppUser actor, @RequestBody Team team) {
        validationService.checkRole(actor, UserRole.SECURITY_OFFICER);
        Team toSave = validationService.validate(new Team(team.getName() == null ? null : team.getName().trim()));
        if (teamRepository.findByName(toSave.getName()).isPresent()) {
            throw new BusinessRuleException("Există deja o echipă cu numele " + toSave.getName());
        }
        Team saved = teamRepository.save(toSave);
        return ResponseEntity.created(URI.create("/api/teams/" + saved.getId())).body(saved);
    }

    /** C5 pentru toate echipele. */
    @GetMapping("/compliance")
    public List<TeamComplianceView> complianceOfAllTeams() {
        return complianceViewService.allTeamsCompliance();
    }

    /** C5 pentru o echipă. */
    @GetMapping("/{id}/compliance")
    public TeamComplianceView compliance(@PathVariable Long id) {
        return complianceViewService.teamCompliance(load(id));
    }

    private Team load(Long id) {
        return teamRepository.findById(id).orElseThrow(() -> new NotFoundException("Echipa #" + id + " nu există"));
    }
}
