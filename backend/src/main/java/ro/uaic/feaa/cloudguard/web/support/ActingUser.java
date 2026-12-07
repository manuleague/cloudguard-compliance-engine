package ro.uaic.feaa.cloudguard.web.support;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marchează parametrul AppUser al unei metode din controller: utilizatorul care face cererea,
 * identificat prin antetul HTTP {@value ActingUserArgumentResolver#HEADER}.
 */
@Target(ElementType.PARAMETER)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface ActingUser {
}
