package ro.uaic.feaa.cloudguard.web.error;

import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import jakarta.servlet.http.HttpServletRequest;
import ro.uaic.feaa.cloudguard.domain.model.BusinessRuleException;
import ro.uaic.feaa.cloudguard.service.validation.DomainValidationException;
import ro.uaic.feaa.cloudguard.service.validation.ForbiddenOperationException;
import ro.uaic.feaa.cloudguard.service.workflow.NotFoundException;
import ro.uaic.feaa.cloudguard.web.support.UnauthenticatedException;

/**
 * Transformă excepțiile de domeniu în coduri HTTP:
 * validare 400, fără identitate 401, fără drept 403, inexistent 404, regulă de business 409.
 *
 * <p>Regulile verificate de listenerii JPA la commit ajung învelite de Spring
 * (ex. TransactionSystemException), de aceea se caută în tot lanțul de cauze.
 */
@RestControllerAdvice
public class RestExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(RestExceptionHandler.class);

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handle(Exception exception, HttpServletRequest request) {
        for (Throwable cause = exception; cause != null; cause = cause.getCause() == cause ? null : cause.getCause()) {
            ResponseEntity<ApiError> mapped = map(cause, request);
            if (mapped != null) {
                return mapped;
            }
        }
        log.error("Eroare neașteptată la {} {}", request.getMethod(), request.getRequestURI(), exception);
        return body(HttpStatus.INTERNAL_SERVER_ERROR, "A apărut o eroare neașteptată", List.of(), request);
    }

    private ResponseEntity<ApiError> map(Throwable ex, HttpServletRequest request) {
        if (ex instanceof DomainValidationException e) {
            return body(HttpStatus.BAD_REQUEST, e.getMessage(), e.getErrors(), request);
        }
        if (ex instanceof UnauthenticatedException e) {
            return body(HttpStatus.UNAUTHORIZED, e.getMessage(), List.of(), request);
        }
        if (ex instanceof ForbiddenOperationException e) {
            return body(HttpStatus.FORBIDDEN, e.getMessage(), List.of(), request);
        }
        if (ex instanceof NotFoundException e) {
            return body(HttpStatus.NOT_FOUND, e.getMessage(), List.of(), request);
        }
        if (ex instanceof BusinessRuleException e) {
            return body(HttpStatus.CONFLICT, e.getMessage(), List.of(), request);
        }
        if (ex instanceof HttpMessageNotReadableException) {
            return body(HttpStatus.BAD_REQUEST, "Corpul cererii nu este un JSON valid pentru această operație",
                    List.of(), request);
        }
        if (ex instanceof MethodArgumentTypeMismatchException e) {
            return body(HttpStatus.BAD_REQUEST, "Valoarea „" + e.getValue() + "” nu este validă pentru " + e.getName(),
                    List.of(), request);
        }
        if (ex instanceof IllegalArgumentException e) {
            return body(HttpStatus.BAD_REQUEST, e.getMessage(), List.of(), request);
        }
        if (ex instanceof DataIntegrityViolationException) {
            return body(HttpStatus.CONFLICT, "Operația încalcă o constrângere a bazei de date", List.of(), request);
        }
        if (ex instanceof ErrorResponse e) {
            // erorile standard Spring MVC: 404 fără handler, 405 metodă nepermisă, 415 etc.
            HttpStatusCode status = e.getStatusCode();
            String detail = e.getBody().getDetail();
            return body(HttpStatus.valueOf(status.value()), detail == null ? ex.getMessage() : detail, List.of(), request);
        }
        return null;
    }

    private static ResponseEntity<ApiError> body(HttpStatus status, String message, List<String> errors,
                                                 HttpServletRequest request) {
        ApiError error = new ApiError(LocalDateTime.now(), status.value(), status.getReasonPhrase(), message,
                errors, request.getRequestURI());
        return ResponseEntity.status(status).body(error);
    }
}
