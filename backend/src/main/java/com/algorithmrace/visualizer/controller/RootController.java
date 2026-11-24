package com.algorithmrace.visualizer.controller;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class RootController {

  @GetMapping("/")
  public ResponseEntity<Map<String, Object>> root() {
    Map<String, Object> status = new LinkedHashMap<>();
    status.put("service", "AlgoRace Benchmark Engine API");
    status.put("status", "ONLINE");
    status.put("version", "1.0.0");
    status.put("documentation", "/swagger-ui.html");
    status.put("catalog", "/api/catalog");
    return ResponseEntity.ok(status);
  }
}
