package ro.uaic.feaa.cloudguard.web.dto;

import java.time.LocalDate;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonProperty;

/** Corpul cererii POST /api/violations/{id}/risk-exception (FR-07). Data are formatul yyyy-MM-dd. */
public record RiskExceptionRequest(@JsonProperty("justification") String justification,
                                   @JsonProperty("validUntil")
                                   @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd")
                                   LocalDate validUntil) {
}
