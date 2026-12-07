package ro.uaic.feaa.cloudguard.web.support;

import org.springframework.core.MethodParameter;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import ro.uaic.feaa.cloudguard.domain.model.AppUser;
import ro.uaic.feaa.cloudguard.domain.repository.AppUserRepository;

/**
 * Transformă antetul X-User (numele de utilizator) în entitatea AppUser,
 * pe care controller-ele o dau mai departe serviciilor de workflow.
 *
 * <p>Modulul Spring Security este opțional în Sprint 4; până la el, identitatea
 * vine din acest antet, iar regulile de rol (FR-01) rămân în serviciile de business.
 */
@Component
public class ActingUserArgumentResolver implements HandlerMethodArgumentResolver {

    public static final String HEADER = "X-User";

    private final AppUserRepository userRepository;

    public ActingUserArgumentResolver(AppUserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public boolean supportsParameter(MethodParameter parameter) {
        return parameter.hasParameterAnnotation(ActingUser.class)
                && AppUser.class.isAssignableFrom(parameter.getParameterType());
    }

    @Override
    public AppUser resolveArgument(MethodParameter parameter, ModelAndViewContainer mavContainer,
                                   NativeWebRequest webRequest, WebDataBinderFactory binderFactory) {
        String username = webRequest.getHeader(HEADER);
        if (username == null || username.isBlank()) {
            throw new UnauthenticatedException("Antetul " + HEADER + " lipsește: cererea trebuie să spună ce utilizator o face");
        }
        return userRepository.findByUsername(username.trim())
                .orElseThrow(() -> new UnauthenticatedException("Utilizatorul " + username.trim() + " nu există"));
    }
}
