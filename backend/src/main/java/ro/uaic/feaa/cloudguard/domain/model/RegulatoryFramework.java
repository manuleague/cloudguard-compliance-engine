package ro.uaic.feaa.cloudguard.domain.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import com.fasterxml.jackson.annotation.JsonRootName;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Root entity pentru agregatul „Cadru de conformitate”
 * (lege, standard sau regulament intern). Componentă: SecurityPolicy.
 *
 * <p>JSON (Sprint 4): politicile se serializează în interiorul cadrului (@JsonManagedReference),
 * iar legătura inversă SecurityPolicy.framework este @JsonBackReference, ca să nu apară cicluri.
 */
@JsonRootName("framework")
@JsonPropertyOrder({"id", "code", "name", "obligationLevel", "policies"})
@Entity
@Table(name = "regulatory_framework")
public class RegulatoryFramework {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Codul cadrului este obligatoriu")
    @Size(max = 20, message = "Codul cadrului poate avea maximum 20 de caractere")
    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @NotBlank(message = "Denumirea cadrului este obligatorie")
    @Column(nullable = false, length = 150)
    private String name;

    @NotNull(message = "Nivelul de obligativitate este obligatoriu")
    @Enumerated(EnumType.STRING)
    @Column(name = "obligation_level", nullable = false, length = 20)
    private ObligationLevel obligationLevel;

    @Valid
    @JsonManagedReference
    @OneToMany(mappedBy = "framework", fetch = FetchType.LAZY,
            cascade = CascadeType.ALL, orphanRemoval = true)
    private List<SecurityPolicy> policies = new ArrayList<>();

    protected RegulatoryFramework() {
        // pentru JPA
    }

    @JsonCreator
    public RegulatoryFramework(@JsonProperty("code") String code,
                               @JsonProperty("name") String name,
                               @JsonProperty("obligationLevel") ObligationLevel obligationLevel) {
        this.code = code;
        this.name = name;
        this.obligationLevel = obligationLevel;
    }

    /** Politicile se adaugă doar prin root, ca să nu existe două politici cu același cod. */
    public void addPolicy(SecurityPolicy policy) {
        boolean duplicate = policies.stream().anyMatch(p -> p.getCode().equals(policy.getCode()));
        if (duplicate) {
            throw new BusinessRuleException("Politica " + policy.getCode() + " există deja în cadrul " + code);
        }
        policy.attachTo(this);
        policies.add(policy);
    }

    /**
     * Scoate politica din cadru; datorită orphanRemoval = true, rândul ei din baza de date se șterge
     * la următorul flush. O politică încă folosită de resurse sau încălcări nu poate fi ștearsă
     * (cheile străine o protejează).
     */
    public void removePolicy(String policyCode) {
        boolean removed = policies.removeIf(p -> p.getCode().equals(policyCode));
        if (!removed) {
            throw new BusinessRuleException("Politica " + policyCode + " nu există în cadrul " + code);
        }
    }

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public ObligationLevel getObligationLevel() {
        return obligationLevel;
    }

    public List<SecurityPolicy> getPolicies() {
        return Collections.unmodifiableList(policies);
    }
}
