package ro.uaic.feaa.cloudguard.service.validation;

import ro.uaic.feaa.cloudguard.domain.model.BusinessRuleException;

/**
 * Utilizatorul nu are rolul cerut sau resursa nu este a echipei lui (FR-01).
 * Rămâne o BusinessRuleException; API-ul REST o transformă în 403 Forbidden.
 */
public class ForbiddenOperationException extends BusinessRuleException {

    public ForbiddenOperationException(String message) {
        super(message);
    }
}
