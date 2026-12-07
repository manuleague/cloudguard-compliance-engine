package ro.uaic.feaa.cloudguard.web.controller;

import java.net.URI;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import ro.uaic.feaa.cloudguard.domain.model.AppUser;
import ro.uaic.feaa.cloudguard.domain.model.BusinessRuleException;
import ro.uaic.feaa.cloudguard.domain.model.Team;
import ro.uaic.feaa.cloudguard.domain.model.UserRole;
import ro.uaic.feaa.cloudguard.domain.repository.AppUserRepository;
import ro.uaic.feaa.cloudguard.domain.repository.TeamRepository;
import ro.uaic.feaa.cloudguard.service.validation.ValidationService;
import ro.uaic.feaa.cloudguard.service.workflow.NotFoundException;
import ro.uaic.feaa.cloudguard.web.dto.UserRequest;
import ro.uaic.feaa.cloudguard.web.support.ActingUser;

/** Resursa REST „utilizatori”. */
@RestController
@RequestMapping("/api/users")
public class UserRestController {

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private TeamRepository teamRepository;

    @Autowired
    private ValidationService validationService;

    @GetMapping
    public List<AppUser> findAll(@RequestParam(required = false) UserRole role) {
        return role == null ? userRepository.findAllByOrderByUsernameAsc() : userRepository.findByRole(role);
    }

    @GetMapping("/{id}")
    public AppUser findById(@PathVariable Long id) {
        return userRepository.findById(id).orElseThrow(() -> new NotFoundException("Utilizatorul #" + id + " nu există"));
    }

    /** Utilizatorul care face cererea (antetul X-User). */
    @GetMapping("/me")
    public AppUser me(@ActingUser AppUser actor) {
        return actor;
    }

    /** Conturile noi le creează ofițerul de securitate. */
    @PostMapping
    @Transactional
    public ResponseEntity<AppUser> create(@ActingUser AppUser actor, @RequestBody UserRequest request) {
        validationService.checkRole(actor, UserRole.SECURITY_OFFICER);
        Team team = request.teamId() == null ? null : teamRepository.findById(request.teamId())
                .orElseThrow(() -> new NotFoundException("Echipa #" + request.teamId() + " nu există"));
        if (request.role() == UserRole.RESOURCE_OWNER && team == null) {
            throw new BusinessRuleException("Un administrator de resurse trebuie să facă parte dintr-o echipă");
        }
        AppUser user = validationService.validate(new AppUser(trim(request.username()), trim(request.email()),
                request.role(), team));
        if (userRepository.findByUsername(user.getUsername()).isPresent()) {
            throw new BusinessRuleException("Există deja un utilizator cu numele " + user.getUsername());
        }
        AppUser saved = userRepository.save(user);
        return ResponseEntity.created(URI.create("/api/users/" + saved.getId())).body(saved);
    }

    private static String trim(String value) {
        return value == null ? null : value.trim();
    }
}
