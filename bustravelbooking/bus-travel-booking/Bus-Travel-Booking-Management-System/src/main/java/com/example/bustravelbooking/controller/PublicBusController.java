package com.example.bustravelbooking.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.example.bustravelbooking.dto.BusResponseDTO;
import com.example.bustravelbooking.dto.SeatMapResponseDTO;
import com.example.bustravelbooking.service.BusCatalogService;

@RestController
@RequestMapping("/api/v1/buses")
public class PublicBusController {

    private final BusCatalogService busCatalogService;

    public PublicBusController(BusCatalogService busCatalogService) {
        this.busCatalogService = busCatalogService;
    }

    @GetMapping("/search")
    public ResponseEntity<List<BusResponseDTO>> searchBuses(
            @RequestParam String source,
            @RequestParam String destination,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate journeyDate) {
        return ResponseEntity.ok(busCatalogService.searchBuses(source, destination, journeyDate));
    }

    @GetMapping("/cities")
    public ResponseEntity<Map<String, List<String>>> getCities() {
        return ResponseEntity.ok(busCatalogService.getAvailableCities());
    }

    @GetMapping("/popular")
    public ResponseEntity<List<BusResponseDTO>> getActiveBuses() {
        return ResponseEntity.ok(busCatalogService.getAllBuses(true));
    }

    @GetMapping("/{busId}/seats")
    public ResponseEntity<SeatMapResponseDTO> getSeatMap(
            @PathVariable Long busId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate journeyDate,
            @RequestParam(required = false) Long excludeBookingId) {
        return ResponseEntity.ok(busCatalogService.getSeatMap(busId, journeyDate, excludeBookingId));
    }
}
