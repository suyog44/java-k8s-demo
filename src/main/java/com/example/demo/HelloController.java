package com.example.demo;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HelloController {

    @Value("${app.version}")
    private String version;

    @GetMapping("/api/info")
    public Map<String, String> home() {
        return Map.of(
                "message", "Hello from Java on Kubernetes!",
                "version", version,
                // In Kubernetes, HOSTNAME is the pod name
                "pod", System.getenv().getOrDefault("HOSTNAME", "local"));
    }
}
