package com.example.bustravelbooking.dto;

public class AdminProfileDTO {

    private boolean authenticated;
    private String username;
    private String fullName;
    private String role;

    public AdminProfileDTO() {
    }

    public AdminProfileDTO(boolean authenticated, String username, String fullName, String role) {
        this.authenticated = authenticated;
        this.username = username;
        this.fullName = fullName;
        this.role = role;
    }

    public boolean isAuthenticated() {
        return authenticated;
    }

    public void setAuthenticated(boolean authenticated) {
        this.authenticated = authenticated;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }
}
