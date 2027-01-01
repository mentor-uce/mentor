package com.mentor.shared.presentation;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** Public probes for infrastructure and Site24x7; they reuse the Actuator health groups (MEN-236). */
@Controller
public class HealthProbeController {

    @GetMapping("/health/live")
    public String live() {
        return "forward:/actuator/health/liveness";
    }

    @GetMapping("/health/ready")
    public String ready() {
        return "forward:/actuator/health/readiness";
    }
}
