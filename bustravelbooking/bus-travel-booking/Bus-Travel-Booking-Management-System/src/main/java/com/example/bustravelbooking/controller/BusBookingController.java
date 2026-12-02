package com.example.bustravelbooking.controller;

import java.time.LocalDate;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.example.bustravelbooking.dto.BusBookingDTO;
import com.example.bustravelbooking.service.BusBookingService;

@RestController
@RequestMapping("/api/v1/bus-bookings")
public class BusBookingController {

    private final BusBookingService busBookingService;

    public BusBookingController(BusBookingService busBookingService) {
        this.busBookingService = busBookingService;
    }

    // Add a new booking
    @PostMapping
    public ResponseEntity<BusBookingDTO> addBooking(
            @RequestBody BusBookingDTO bookingDTO) {

        BusBookingDTO savedBooking =
                busBookingService.addBooking(bookingDTO);

        return new ResponseEntity<>(savedBooking, HttpStatus.CREATED);
    }

    // Get all bookings
    @GetMapping
    public ResponseEntity<List<BusBookingDTO>> getAllBookings() {
        return ResponseEntity.ok(busBookingService.getAllBookings());
    }

    // Get booking by ID
    @GetMapping("/{id}")
    public ResponseEntity<BusBookingDTO> getBookingById(
            @PathVariable Integer id) {

        return ResponseEntity.ok(
                busBookingService.getBookingById(id));
    }

    // Update booking
    @PutMapping("/{id}")
    public ResponseEntity<BusBookingDTO> updateBooking(
            @PathVariable Integer id,
            @RequestBody BusBookingDTO bookingDTO) {

        return ResponseEntity.ok(
                busBookingService.updateBooking(id, bookingDTO));
    }

    // Delete booking
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBooking(
            @PathVariable Integer id) {

        busBookingService.deleteBooking(id);

        return ResponseEntity.noContent().build();
    }

    // Report by route
    @GetMapping("/reports/route")
    public ResponseEntity<List<BusBookingDTO>> getBookingsByRoute(
            @RequestParam String source,
            @RequestParam("dest") String destination) {

        return ResponseEntity.ok(
                busBookingService.getBookingsByRoute(source, destination));
    }

    // Report by travel date
    @GetMapping("/reports/date")
    public ResponseEntity<List<BusBookingDTO>> getBookingsByDate(
            @RequestParam LocalDate travelDate) {

        return ResponseEntity.ok(
                busBookingService.getBookingsByDate(travelDate));
    }

    // Report by passenger name
    @GetMapping("/reports/passenger")
    public ResponseEntity<List<BusBookingDTO>> getBookingsByPassenger(
            @RequestParam String passengerName) {

        return ResponseEntity.ok(
                busBookingService.getBookingsByPassenger(passengerName));
    }
}