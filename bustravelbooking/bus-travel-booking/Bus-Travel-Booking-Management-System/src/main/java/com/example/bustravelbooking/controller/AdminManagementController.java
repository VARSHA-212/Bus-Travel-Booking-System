package com.example.bustravelbooking.controller;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.example.bustravelbooking.dto.*;
import com.example.bustravelbooking.service.BusCatalogService;
import com.example.bustravelbooking.service.ContactMessageService;
import com.example.bustravelbooking.service.TicketBookingService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminManagementController {

    private final TicketBookingService bookingService;
    private final BusCatalogService busCatalogService;
    private final ContactMessageService contactMessageService;

    public AdminManagementController(
            TicketBookingService bookingService,
            BusCatalogService busCatalogService,
            ContactMessageService contactMessageService) {
        this.bookingService = bookingService;
        this.busCatalogService = busCatalogService;
        this.contactMessageService = contactMessageService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<DashboardStatsDTO> getDashboardStats() {
        return ResponseEntity.ok(bookingService.getDashboardStats());
    }

    @GetMapping("/bookings")
    public ResponseEntity<List<TicketBookingResponseDTO>> searchBookings(
            @RequestParam(required = false) String passengerName,
            @RequestParam(required = false) String mobileNumber,
            @RequestParam(required = false) String bookingId,
            @RequestParam(required = false) String source,
            @RequestParam(required = false) String destination,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate journeyDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate bookingDate,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(bookingService.searchAdminBookings(
                passengerName, mobileNumber, bookingId, source, destination, journeyDate, bookingDate, status));
    }

    @GetMapping("/bookings/{id}")
    public ResponseEntity<TicketBookingResponseDTO> getBookingById(@PathVariable Long id) {
        return ResponseEntity.ok(bookingService.getById(id));
    }

    @PutMapping("/bookings/{id}")
    public ResponseEntity<TicketBookingResponseDTO> updateBooking(
            @PathVariable Long id,
            @Valid @RequestBody BookingUpdateRequestDTO request) {
        return ResponseEntity.ok(bookingService.updateBooking(id, request));
    }

    @PostMapping("/bookings/{id}/cancel")
    public ResponseEntity<TicketBookingResponseDTO> cancelBooking(@PathVariable Long id) {
        return ResponseEntity.ok(bookingService.cancelBookingById(id));
    }

    @DeleteMapping("/bookings/{id}")
    public ResponseEntity<Void> deleteBooking(@PathVariable Long id) {
        bookingService.deleteBookingPermanently(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/buses")
    public ResponseEntity<List<BusResponseDTO>> getAllBuses() {
        return ResponseEntity.ok(busCatalogService.getAllBuses(false));
    }

    @PostMapping("/buses")
    public ResponseEntity<BusResponseDTO> createBus(@Valid @RequestBody BusRequestDTO request) {
        return new ResponseEntity<>(busCatalogService.createBus(request), HttpStatus.CREATED);
    }

    @PutMapping("/buses/{id}")
    public ResponseEntity<BusResponseDTO> updateBus(
            @PathVariable Long id,
            @Valid @RequestBody BusRequestDTO request) {
        return ResponseEntity.ok(busCatalogService.updateBus(id, request));
    }

    @PatchMapping("/buses/{id}/toggle")
    public ResponseEntity<BusResponseDTO> toggleBus(@PathVariable Long id) {
        return ResponseEntity.ok(busCatalogService.toggleBusStatus(id));
    }

    @DeleteMapping("/buses/{id}")
    public ResponseEntity<Void> deleteBus(@PathVariable Long id) {
        busCatalogService.deleteBus(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/customers")
    public ResponseEntity<List<CustomerSummaryDTO>> getCustomers() {
        return ResponseEntity.ok(bookingService.getCustomerSummaries());
    }

    @GetMapping("/messages")
    public ResponseEntity<List<ContactMessageDTO>> getContactMessages() {
        return ResponseEntity.ok(contactMessageService.getAllMessages());
    }
}
