package com.example.bustravelbooking.service;

import org.springframework.stereotype.Service;

import com.example.bustravelbooking.dto.AdminProfileDTO;
import com.example.bustravelbooking.entity.AdminUser;
import com.example.bustravelbooking.exception.UnauthorizedException;
import com.example.bustravelbooking.repository.AdminUserRepository;

@Service
public class AdminAuthService {

    private final AdminUserRepository adminUserRepository;
    private final PasswordHasher passwordHasher;

    public AdminAuthService(AdminUserRepository adminUserRepository, PasswordHasher passwordHasher) {
        this.adminUserRepository = adminUserRepository;
        this.passwordHasher = passwordHasher;
    }

    public AdminProfileDTO authenticate(String username, String password) {
        AdminUser admin = adminUserRepository.findByUsernameIgnoreCase(username.trim())
                .orElseThrow(() -> new UnauthorizedException("Invalid admin username or password"));

        if (!passwordHasher.matches(password, admin.getPasswordHash())) {
            throw new UnauthorizedException("Invalid admin username or password");
        }

        return new AdminProfileDTO(true, admin.getUsername(), admin.getFullName(), admin.getRole());
    }
}
