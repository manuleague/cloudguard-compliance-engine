package ro.uaic.feaa.cloudguard.web.support;

import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import jakarta.servlet.http.HttpServletRequest;
import ro.uaic.feaa.cloudguard.service.audit.ClientIpProvider;

/**
 * Adresa IP salvată în jurnalul de audit: cea a cererii HTTP curente
 * (prima adresă din X-Forwarded-For dacă aplicația stă în spatele unui proxy).
 * În afara unei cereri (teste de servicii, date demo) se folosește adresa locală.
 */
@Component
public class RequestClientIpProvider implements ClientIpProvider {

    static final String LOCAL = "127.0.0.1";

    @Override
    public String currentIp() {
        RequestAttributes attributes = RequestContextHolder.getRequestAttributes();
        if (!(attributes instanceof ServletRequestAttributes servletAttributes)) {
            return LOCAL;
        }
        HttpServletRequest request = servletAttributes.getRequest();
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
