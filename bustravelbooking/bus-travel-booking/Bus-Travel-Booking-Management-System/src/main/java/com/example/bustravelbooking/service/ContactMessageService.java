package com.example.bustravelbooking.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.example.bustravelbooking.dto.ContactMessageDTO;
import com.example.bustravelbooking.entity.ContactMessage;
import com.example.bustravelbooking.repository.ContactMessageRepository;

@Service
public class ContactMessageService {

    private final ContactMessageRepository contactMessageRepository;

    public ContactMessageService(ContactMessageRepository contactMessageRepository) {
        this.contactMessageRepository = contactMessageRepository;
    }

    public ContactMessageDTO saveMessage(ContactMessageDTO dto) {
        ContactMessage msg = new ContactMessage();
        msg.setName(dto.getName().trim());
        msg.setEmail(dto.getEmail().trim());
        msg.setPhone(dto.getPhone() != null ? dto.getPhone().trim() : null);
        msg.setSubject(dto.getSubject().trim());
        msg.setMessage(dto.getMessage().trim());
        msg.setCreatedAt(LocalDateTime.now());
        ContactMessage saved = contactMessageRepository.save(msg);
        return toDTO(saved);
    }

    public List<ContactMessageDTO> getAllMessages() {
        return contactMessageRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    private ContactMessageDTO toDTO(ContactMessage m) {
        ContactMessageDTO dto = new ContactMessageDTO();
        dto.setId(m.getId());
        dto.setName(m.getName());
        dto.setEmail(m.getEmail());
        dto.setPhone(m.getPhone());
        dto.setSubject(m.getSubject());
        dto.setMessage(m.getMessage());
        dto.setCreatedAt(m.getCreatedAt());
        return dto;
    }
}
