package ro.uaic.feaa.cloudguard.web.error;

import java.time.LocalDateTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import com.fasterxml.jackson.annotation.JsonRootName;

/** Corpul JSON al unui răspuns de eroare. */
@JsonRootName("error")
@JsonInclude(JsonInclude.Include.NON_EMPTY)
@JsonPropertyOrder({"timestamp", "status", "error", "message", "errors", "path"})
public record ApiError(LocalDateTime timestamp,
                       int status,
                       String error,
                       String message,
                       List<String> errors,
                       String path) {
}
