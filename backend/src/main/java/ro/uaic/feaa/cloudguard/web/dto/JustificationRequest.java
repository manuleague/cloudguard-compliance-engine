package ro.uaic.feaa.cloudguard.web.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

/** Corpul cererii POST /api/violations/{id}/resolve (US-04). */
public record JustificationRequest(@JsonProperty("justification") String justification) {
}
