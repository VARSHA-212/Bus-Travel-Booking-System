package com.example.bustravelbooking.service;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.bustravelbooking.dto.BusRequestDTO;
import com.example.bustravelbooking.dto.BusResponseDTO;
import com.example.bustravelbooking.dto.SeatMapResponseDTO;
import com.example.bustravelbooking.entity.BookedSeat;
import com.example.bustravelbooking.entity.Bus;
import com.example.bustravelbooking.exception.ResourceNotFoundException;
import com.example.bustravelbooking.repository.BookedSeatRepository;
import com.example.bustravelbooking.repository.BusCatalogRepository;

@Service
public class BusCatalogService {

    private final BusCatalogRepository busCatalogRepository;
    private final BookedSeatRepository bookedSeatRepository;
    private final SeatLayoutHelper seatLayoutHelper;

    public BusCatalogService(
            BusCatalogRepository busCatalogRepository,
            BookedSeatRepository bookedSeatRepository,
            SeatLayoutHelper seatLayoutHelper) {
        this.busCatalogRepository = busCatalogRepository;
        this.bookedSeatRepository = bookedSeatRepository;
        this.seatLayoutHelper = seatLayoutHelper;
    }

    public List<BusResponseDTO> searchBuses(String source, String destination, LocalDate journeyDate) {
        if (source == null || source.trim().isEmpty()
                || destination == null || destination.trim().isEmpty()) {
            throw new IllegalArgumentException("Source and destination locations are required");
        }
        if (source.trim().equalsIgnoreCase(destination.trim())) {
            throw new IllegalArgumentException("Source and destination must be different");
        }
        if (journeyDate == null || journeyDate.isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Journey date must be today or a future date");
        }

        List<Bus> matchingBuses = busCatalogRepository
                .findBySourceIgnoreCaseAndDestinationIgnoreCaseAndActiveTrueOrderByDepartureTimeAsc(
                        source.trim(), destination.trim());

        return matchingBuses.stream()
                .map(bus -> toResponseDTO(bus, journeyDate))
                .collect(Collectors.toList());
    }

    public SeatMapResponseDTO getSeatMap(Long busId, LocalDate journeyDate, Long excludeBookingId) {
        if (journeyDate == null) {
            throw new IllegalArgumentException("Journey date is required");
        }
        Bus bus = busCatalogRepository.findById(busId)
                .orElseThrow(() -> new ResourceNotFoundException("Bus not found with id: " + busId));

        List<BookedSeat> bookedSeatRows = bookedSeatRepository.findByBusIdAndJourneyDate(busId, journeyDate);
        Set<String> bookedSet = bookedSeatRows.stream()
                .filter(bs -> excludeBookingId == null || !bs.getBooking().getId().equals(excludeBookingId))
                .map(bs -> bs.getSeatNumber().toUpperCase())
                .collect(Collectors.toSet());

        List<SeatMapResponseDTO.SeatInfoDTO> layout = seatLayoutHelper.buildLayout(bus, bookedSet);
        List<String> bookedList = layout.stream()
                .filter(SeatMapResponseDTO.SeatInfoDTO::isBooked)
                .map(SeatMapResponseDTO.SeatInfoDTO::getSeatNumber)
                .collect(Collectors.toList());

        SeatMapResponseDTO response = new SeatMapResponseDTO();
        BusResponseDTO busDTO = toResponseDTO(bus, journeyDate);
        busDTO.setAvailableSeats(Math.max(0, bus.getTotalSeats() - bookedList.size()));
        response.setBus(busDTO);
        response.setJourneyDate(journeyDate);
        response.setTotalSeats(bus.getTotalSeats());
        response.setAvailableSeats(Math.max(0, bus.getTotalSeats() - bookedList.size()));
        response.setBookedSeats(bookedList);
        response.setSeats(layout);
        return response;
    }

    public List<BusResponseDTO> getAllBuses(boolean activeOnly) {
        List<Bus> buses = busCatalogRepository.findAllByOrderByIdDesc();
        LocalDate today = LocalDate.now();
        return buses.stream()
                .filter(b -> !activeOnly || Boolean.TRUE.equals(b.getActive()))
                .map(b -> toResponseDTO(b, today))
                .collect(Collectors.toList());
    }

    public Map<String, List<String>> getAvailableCities() {
        Map<String, List<String>> cities = new HashMap<>();
        cities.put("sources", busCatalogRepository.findDistinctActiveSources());
        cities.put("destinations", busCatalogRepository.findDistinctActiveDestinations());
        return cities;
    }

    @Transactional
    public BusResponseDTO createBus(BusRequestDTO dto) {
        validateBusRequest(dto, null);
        Bus bus = new Bus();
        applyBusFields(bus, dto);
        Bus saved = busCatalogRepository.save(bus);
        return toResponseDTO(saved, LocalDate.now());
    }

    @Transactional
    public BusResponseDTO updateBus(Long id, BusRequestDTO dto) {
        Bus bus = busCatalogRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Bus not found with id: " + id));
        validateBusRequest(dto, id);
        applyBusFields(bus, dto);
        Bus saved = busCatalogRepository.save(bus);
        return toResponseDTO(saved, LocalDate.now());
    }

    @Transactional
    public BusResponseDTO toggleBusStatus(Long id) {
        Bus bus = busCatalogRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Bus not found with id: " + id));
        bus.setActive(!Boolean.TRUE.equals(bus.getActive()));
        Bus saved = busCatalogRepository.save(bus);
        return toResponseDTO(saved, LocalDate.now());
    }

    @Transactional
    public void deleteBus(Long id) {
        Bus bus = busCatalogRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Bus not found with id: " + id));
        if (bookedSeatRepository.existsByBusId(id)) {
            throw new IllegalArgumentException(
                    "Cannot delete bus with active seat reservations. Deactivate it instead.");
        }
        busCatalogRepository.delete(bus);
    }

    private void validateBusRequest(BusRequestDTO dto, Long currentId) {
        if (dto.getSource().trim().equalsIgnoreCase(dto.getDestination().trim())) {
            throw new IllegalArgumentException("Source and destination must be different");
        }
        busCatalogRepository.findByBusNumberIgnoreCase(dto.getBusNumber().trim())
                .ifPresent(existing -> {
                    if (currentId == null || !existing.getId().equals(currentId)) {
                        throw new IllegalArgumentException("Bus number already exists: " + dto.getBusNumber());
                    }
                });
    }

    private void applyBusFields(Bus bus, BusRequestDTO dto) {
        bus.setBusNumber(dto.getBusNumber().trim().toUpperCase());
        bus.setOperatorName(dto.getOperatorName().trim());
        bus.setBusType(dto.getBusType().trim());
        bus.setSource(dto.getSource().trim());
        bus.setDestination(dto.getDestination().trim());
        bus.setDepartureTime(dto.getDepartureTime());
        bus.setArrivalTime(dto.getArrivalTime());
        bus.setDuration(resolveDuration(dto.getDuration(), dto.getDepartureTime(), dto.getArrivalTime()));
        bus.setBoardingPoint(dto.getBoardingPoint().trim());
        bus.setDroppingPoint(dto.getDroppingPoint().trim());
        bus.setTotalSeats(dto.getTotalSeats());
        bus.setFare(dto.getFare());
        bus.setAmenities(dto.getAmenities() != null ? dto.getAmenities().trim() : "GPS Tracking, Reading Light, Charging Point");
        bus.setActive(dto.getActive() != null ? dto.getActive() : Boolean.TRUE);
    }

    private String resolveDuration(String provided, LocalTime dep, LocalTime arr) {
        if (provided != null && !provided.trim().isEmpty()) {
            return provided.trim();
        }
        long minutes = Duration.between(dep, arr).toMinutes();
        if (minutes <= 0) {
            minutes += 24 * 60;
        }
        long hours = minutes / 60;
        long rem = minutes % 60;
        return hours + "h " + rem + "m";
    }

    public BusResponseDTO toResponseDTO(Bus bus, LocalDate journeyDate) {
        BusResponseDTO dto = new BusResponseDTO();
        dto.setId(bus.getId());
        dto.setBusNumber(bus.getBusNumber());
        dto.setOperatorName(bus.getOperatorName());
        dto.setBusType(bus.getBusType());
        dto.setSource(bus.getSource());
        dto.setDestination(bus.getDestination());
        dto.setDepartureTime(bus.getDepartureTime());
        dto.setArrivalTime(bus.getArrivalTime());
        dto.setDuration(bus.getDuration());
        dto.setBoardingPoint(bus.getBoardingPoint());
        dto.setDroppingPoint(bus.getDroppingPoint());
        dto.setTotalSeats(bus.getTotalSeats());
        long bookedCount = journeyDate != null
                ? bookedSeatRepository.countByBusIdAndJourneyDate(bus.getId(), journeyDate)
                : 0;
        dto.setAvailableSeats((int) Math.max(0, bus.getTotalSeats() - bookedCount));
        dto.setFare(bus.getFare());
        dto.setAmenities(bus.getAmenities());
        dto.setActive(bus.getActive());
        return dto;
    }
}
