package ro.uaic.feaa.cloudguard.web.support;

/** Cererea nu spune cine o face, sau utilizatorul nu există (401 Unauthorized). */
public class UnauthenticatedException extends RuntimeException {

    public UnauthenticatedException(String message) {
        super(message);
    }
}
