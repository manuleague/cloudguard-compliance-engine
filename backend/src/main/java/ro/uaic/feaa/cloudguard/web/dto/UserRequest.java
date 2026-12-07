package ro.uaic.feaa.cloudguard.web.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonRootName;

import ro.uaic.feaa.cloudguard.domain.model.UserRole;

/** Corpul cererii POST /api/users. Echipa se dă prin id (opțională pentru ofițer și auditor). */
@JsonRootName("user")
public record UserRequest(@JsonProperty("username") String username,
                          @JsonProperty("email") String email,
                          @JsonProperty("role") UserRole role,
                          @JsonProperty("teamId") Long teamId) {
}
