package com.mentor.auth.presentation;

import com.mentor.auth.application.*;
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
    @ExceptionHandler(RegistrationFailure.class)
    public ResponseEntity<Map<String,Object>> failure(RegistrationFailure error) {
        return ResponseEntity.status(error.status()).body(Map.of("message",error.getMessage(),"errors",error.errors()));
    }
    @ExceptionHandler(org.springframework.dao.DataAccessException.class)
    public ResponseEntity<Map<String,String>> persistenceUnavailable() {
        return ResponseEntity.status(503).body(Map.of("message","Registration persistence is temporarily unavailable"));
    }
    public record Request(String fullName,String email,String career,String password) {
        @Override public String toString() { return "RegistrationRequest[credentials redacted]"; }
    }
}
