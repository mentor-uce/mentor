package com.mentor.auth.infrastructure;

import com.mentor.auth.application.*;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/** Backend-only client credentials; the SPA never receives provisioning privileges. */
@Component
public class KeycloakIdentityProvisioning implements IdentityProvisioning {
    private static final Logger log=LoggerFactory.getLogger(KeycloakIdentityProvisioning.class);
    private final RestClient http;
    private final String base,realm,clientId,secret;
    private final boolean sendEmail;
    public KeycloakIdentityProvisioning(
            @Value("${mentor.registration.keycloak-url:}") String base,
            @Value("${mentor.registration.realm:mentor}") String realm,
            @Value("${mentor.registration.client-id:mentor-registration}") String clientId,
            @Value("${mentor.registration.client-secret:}") String secret,
            @Value("${mentor.registration.send-verification-email:false}") boolean sendEmail) {
        this.base=base.replaceAll("/+$",""); this.realm=realm; this.clientId=clientId; this.secret=secret; this.sendEmail=sendEmail;
        var factory=new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(10));
        this.http=RestClient.builder().requestFactory(factory).build();
    }
    private String token() {
        if(base.isBlank() || secret.isBlank()) throw new RegistrationFailure(503,"Account registration is not configured");
        var form=new LinkedMultiValueMap<String,String>();
        form.add("grant_type","client_credentials"); form.add("client_id",clientId); form.add("client_secret",secret);
        var response=http.post().uri(base+"/realms/{realm}/protocol/openid-connect/token",realm)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(Token.class);
        if(response==null || response.access_token()==null) throw new RegistrationFailure(503,"Account registration is temporarily unavailable");
        return response.access_token();
    }
    public String createStudent(RegistrationCommand command) {
        String id=null;
        try {
            String access=token();
            String[] names=command.fullName().split("\\s+",2);
            var response=http.post().uri(base+"/admin/realms/{realm}/users",realm).headers(headers->headers.setBearerAuth(access))
                .contentType(MediaType.APPLICATION_JSON).body(Map.of(
                    "username",command.email(),"email",command.email(),"enabled",true,"emailVerified",false,
                    "firstName",names[0],"lastName",names.length>1?names[1]:"",
                    "credentials",List.of(Map.of("type","password","value",command.password(),"temporary",false))))
                .retrieve().toBodilessEntity();
            var location=response.getHeaders().getLocation();
            if(location==null || response.getStatusCode().value()!=201) throw new RegistrationFailure(503,"Account registration is temporarily unavailable");
            String path=location.getPath();
            id=UUID.fromString(path.substring(path.lastIndexOf('/')+1)).toString();
            var role=http.get().uri(base+"/admin/realms/{realm}/roles/STUDENT",realm).headers(headers->headers.setBearerAuth(access))
                .retrieve().body(Map.class);
            if(role==null || !"STUDENT".equals(role.get("name"))) throw new RegistrationFailure(503,"Student role provisioning is unavailable");
            http.post().uri(base+"/admin/realms/{realm}/users/{id}/role-mappings/realm",realm,id)
                .headers(headers->headers.setBearerAuth(access)).contentType(MediaType.APPLICATION_JSON).body(List.of(role))
                .retrieve().toBodilessEntity();
            return id;
        } catch(RuntimeException failure) {
            if(id!=null) {
                try { deleteCreatedStudent(id); } catch(RuntimeException cleanup) { throw new RegistrationFailure(503,"Account registration requires reconciliation; contact support"); }
            }
            if(failure instanceof RestClientResponseException response && response.getStatusCode().value()==409)
                throw new RegistrationFailure(409,"This institutional email is already registered");
            if(failure instanceof RegistrationFailure known) throw known;
            throw new RegistrationFailure(503,"Account registration is temporarily unavailable");
        }
    }
    public void deleteCreatedStudent(String id) {
        String access=token();
        http.delete().uri(base+"/admin/realms/{realm}/users/{id}",realm,id).headers(headers->headers.setBearerAuth(access))
                .retrieve().toBodilessEntity();
    }
    @Override
    public boolean verificationEmailRequired() { return sendEmail; }
    public boolean sendVerification(String id) {
        if(!sendEmail) return false;
        try {
            String access=token();
            http.put().uri(base+"/admin/realms/{realm}/users/{id}/execute-actions-email",realm,id)
                .headers(headers->headers.setBearerAuth(access)).contentType(MediaType.APPLICATION_JSON)
                .body(List.of("VERIFY_EMAIL")).retrieve().toBodilessEntity();
            return true;
        } catch(RestClientException unavailable) { return false; }
    }
    @Override
    public void resendVerification(String email) {
        if(!sendEmail) throw new RegistrationFailure(503,"Verification emails are not enabled");
        List<?> users;
        try {
            String access=token();
            users=http.get().uri(base+"/admin/realms/{realm}/users?email={email}&exact=true",realm,email)
                .headers(headers->headers.setBearerAuth(access)).retrieve().body(List.class);
        } catch(RestClientException unavailable) {
            throw new RegistrationFailure(503,"The verification email service is temporarily unavailable");
        }
        if(users==null || users.isEmpty()) return;
        if(users.get(0) instanceof Map<?,?> user && user.get("id") instanceof String id && !Boolean.TRUE.equals(user.get("emailVerified"))) {
            // Only logged: an error response here would reveal that the account exists.
            if(!sendVerification(id)) log.warn("Verification email could not be resent for subject {}",id);
        }
    }
    public record Token(String access_token) {
        @Override public String toString() { return "ProvisioningToken[redacted]"; }
    }

    @Override
    public boolean assignTutorRole(String keycloakUserId) {
        try {
            String access = token();
            List<?> currentRoles = http.get()
                    .uri(base + "/admin/realms/{realm}/users/{id}/role-mappings/realm", realm, keycloakUserId)
                    .headers(headers -> headers.setBearerAuth(access))
                    .retrieve()
                    .body(List.class);
            boolean alreadyTutor = currentRoles != null && currentRoles.stream()
                    .anyMatch(item -> item instanceof Map<?, ?> map && "TUTOR".equals(map.get("name")));
            if (alreadyTutor) {
                return false;
            }
            var tutorRole = http.get()
                    .uri(base + "/admin/realms/{realm}/roles/TUTOR", realm)
                    .headers(headers -> headers.setBearerAuth(access))
                    .retrieve()
                    .body(Map.class);
            if (tutorRole == null || !"TUTOR".equals(tutorRole.get("name"))) {
                throw new RegistrationFailure(503, "Tutor role provisioning is unavailable");
            }
            http.post()
                    .uri(base + "/admin/realms/{realm}/users/{id}/role-mappings/realm", realm, keycloakUserId)
                    .headers(headers -> headers.setBearerAuth(access))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(List.of(tutorRole))
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (RegistrationFailure known) {
            throw known;
        } catch (RestClientResponseException response) {
            if (response.getStatusCode().value() == 404) {
                throw new RegistrationFailure(404, "User identity was not found");
            }
            throw new RegistrationFailure(503, "Tutor role activation is temporarily unavailable");
        } catch (RuntimeException failure) {
            throw new RegistrationFailure(503, "Tutor role activation is temporarily unavailable");
        }
    }

}
