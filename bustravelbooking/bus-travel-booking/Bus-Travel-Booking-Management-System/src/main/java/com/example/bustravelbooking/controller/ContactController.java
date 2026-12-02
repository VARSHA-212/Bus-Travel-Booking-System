package com.example.bustravelbooking.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.example.bustravelbooking.dto.ContactMessageDTO;
import com.example.bustravelbooking.service.ContactMessageService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/contact")
public class ContactController {

    private final ContactMessageService contactMessageService;

    public ContactController(ContactMessageService contactMessageService) {
        this.contactMessageService = contactMessageService;
    }

    @PostMapping
    public ResponseEntity<ContactMessageDTO> submitContactMessage(
            @Valid @RequestBody ContactMessageDTO dto) {
        return new ResponseEntity<>(contactMessageService.saveMessage(dto), HttpStatus.CREATED);
    }
}
