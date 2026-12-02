package com.example.bustravelbooking.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.example.bustravelbooking.config.AdminAuthInterceptor;
import com.example.bustravelbooking.dto.AdminLoginRequestDTO;
import com.example.bustravelbooking.dto.AdminProfileDTO;
import com.example.bustravelbooking.service.AdminAuthService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/admin/auth")
public class AdminAuthController {

    private final AdminAuthService adminAuthService;

    public AdminAuthController(AdminAuthService adminAuthService) {
        this.adminAuthService = adminAuthService;
    }

    @PostMapping("/login")
    public ResponseEntity<AdminProfileDTO> login(
            @Valid @RequestBody AdminLoginRequestDTO request,
            HttpServletRequest httpRequest) {
        AdminProfileDTO profile = adminAuthService.authenticate(request.getUsername(), request.getPassword());
        HttpSession session = httpRequest.getSession(true);
        session.setAttribute(AdminAuthInterceptor.SESSION_ADMIN_KEY, profile);
        return ResponseEntity.ok(profile);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest httpRequest) {
        HttpSession session = httpRequest.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public ResponseEntity<AdminProfileDTO> currentAdmin(HttpServletRequest httpRequest) {
        HttpSession session = httpRequest.getSession(false);
        if (session != null) {
            Object profile = session.getAttribute(AdminAuthInterceptor.SESSION_ADMIN_KEY);
            if (profile instanceof AdminProfileDTO adminProfile) {
                return ResponseEntity.ok(adminProfile);
            }
        }
        return ResponseEntity.ok(new AdminProfileDTO(false, null, null, null));
    }
}
