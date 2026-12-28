package com.mentor.auth.presentation;

import com.mentor.auth.application.*;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class RegistrationController {
    private final RegistrationService service;
    private final com.mentor.auth.infrastructure.RegistrationRateLimit rateLimit;
    public RegistrationController(RegistrationService service,com.mentor.auth.infrastructure.RegistrationRateLimit rateLimit) { this.service=service; this.rateLimit=rateLimit; }
    @PostMapping("/register")
    public ResponseEntity<RegistrationService.Result> register(@RequestBody Request request,jakarta.servlet.http.HttpServletRequest http) {
        rateLimit.check(http.getRemoteAddr());
        var command=RegistrationCommand.validate(request.fullName(),request.email(),request.career(),request.password());
        return ResponseEntity.status(201).body(service.register(command));
    }
    @PostMapping("/resend-verification")
    @ApiResponses({
        @ApiResponse(responseCode="204",description="Request accepted, whether or not the email is registered"),
        @ApiResponse(responseCode="400",description="Invalid institutional email"),
        @ApiResponse(responseCode="429",description="Too many requests; retry after one minute"),
        @ApiResponse(responseCode="503",description="Verification email service unavailable")
    })
    public ResponseEntity<Void> resendVerification(@RequestBody ResendRequest request,jakarta.servlet.http.HttpServletRequest http) {
        rateLimit.check(http.getRemoteAddr());
        String email=service.validateResendEmail(request.email());
        rateLimit.checkResend(email);
        service.resendVerification(email);
        return ResponseEntity.noContent().build();
    }
    @ExceptionHandler(RegistrationFailure.class)
    public ResponseEntity<Map<String,Object>> failure(RegistrationFailure error) {
        var body=new java.util.LinkedHashMap<String,Object>(Map.of("message",error.getMessage(),"errors",error.errors()));
        if(error.status()==429) body.put("code","RATE_LIMITED");
        return ResponseEntity.status(error.status()).body(body);
    }
    @ExceptionHandler(org.springframework.dao.DataAccessException.class)
    public ResponseEntity<Map<String,String>> persistenceUnavailable() {
        return ResponseEntity.status(503).body(Map.of("message","Registration persistence is temporarily unavailable"));
    }
    public record ResendRequest(String email) { }
    public record Request(String fullName,String email,String career,String password) {
        @Override public String toString() { return "RegistrationRequest[credentials redacted]"; }
    }
}
