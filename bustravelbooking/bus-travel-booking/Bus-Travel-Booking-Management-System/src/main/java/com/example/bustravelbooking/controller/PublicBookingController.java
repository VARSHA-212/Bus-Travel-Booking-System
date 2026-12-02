package com.example.bustravelbooking.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.example.bustravelbooking.dto.BookingCreateRequestDTO;
import com.example.bustravelbooking.dto.BookingUpdateRequestDTO;
import com.example.bustravelbooking.dto.TicketBookingResponseDTO;
import com.example.bustravelbooking.service.PdfTicketGenerator;
import com.example.bustravelbooking.service.TicketBookingService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/bookings")
public class PublicBookingController {

    private final TicketBookingService bookingService;
    private final PdfTicketGenerator pdfTicketGenerator;

    public PublicBookingController(
            TicketBookingService bookingService,
            PdfTicketGenerator pdfTicketGenerator) {
        this.bookingService = bookingService;
        this.pdfTicketGenerator = pdfTicketGenerator;
    }

    @PostMapping
    public ResponseEntity<TicketBookingResponseDTO> confirmBooking(
            @Valid @RequestBody BookingCreateRequestDTO request) {
        TicketBookingResponseDTO created = bookingService.createBooking(request);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @GetMapping("/lookup")
    public ResponseEntity<List<TicketBookingResponseDTO>> lookupBookings(
            @RequestParam String query) {
        return ResponseEntity.ok(bookingService.lookupCustomerBookings(query));
    }

    @GetMapping("/{bookingCode}")
    public ResponseEntity<TicketBookingResponseDTO> getTicketByCode(
            @PathVariable String bookingCode) {
        return ResponseEntity.ok(bookingService.getByBookingCode(bookingCode));
    }

    @PutMapping("/{bookingCode}")
    public ResponseEntity<TicketBookingResponseDTO> updateCustomerBooking(
            @PathVariable String bookingCode,
            @Valid @RequestBody BookingUpdateRequestDTO request) {
        return ResponseEntity.ok(bookingService.updateCustomerBooking(bookingCode, request));
    }

    @DeleteMapping("/{bookingCode}")
    public ResponseEntity<Void> deleteCustomerBooking(@PathVariable String bookingCode) {
        bookingService.deleteCustomerBooking(bookingCode);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{bookingCode}/cancel")
    public ResponseEntity<TicketBookingResponseDTO> cancelBooking(
            @PathVariable String bookingCode,
            @RequestBody(required = false) Map<String, String> body) {
        String contact = body != null ? body.get("contact") : null;
        return ResponseEntity.ok(bookingService.cancelBookingByCode(bookingCode, contact));
    }

    @GetMapping("/{bookingCode}/ticket.pdf")
    public ResponseEntity<byte[]> downloadTicketPdf(@PathVariable String bookingCode) {
        TicketBookingResponseDTO ticket = bookingService.getByBookingCode(bookingCode);
        byte[] pdfBytes = pdfTicketGenerator.generateTicketPdf(ticket);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDispositionFormData("attachment", "Ticket-" + ticket.getBookingCode() + ".pdf");
        headers.setContentLength(pdfBytes.length);

        return new ResponseEntity<>(pdfBytes, headers, HttpStatus.OK);
    }
}
