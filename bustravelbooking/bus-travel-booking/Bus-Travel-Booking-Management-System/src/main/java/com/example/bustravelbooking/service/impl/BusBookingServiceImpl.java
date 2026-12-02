
package com.example.bustravelbooking.service.impl;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.example.bustravelbooking.dto.BusBookingDTO;
import com.example.bustravelbooking.entity.BusBooking;
import com.example.bustravelbooking.repository.BusRepository;
import com.example.bustravelbooking.service.BusBookingService;

@Service
public class BusBookingServiceImpl implements BusBookingService {

    private final BusRepository busRepository;

    public BusBookingServiceImpl(BusRepository busRepository) {
        this.busRepository = busRepository;
    }

    @Override
    public BusBookingDTO addBooking(BusBookingDTO bookingDTO) {

        validateBooking(bookingDTO, null);

        BusBooking booking = convertToEntity(bookingDTO);

        BusBooking savedBooking = busRepository.save(booking);

        return convertToDTO(savedBooking);
    }

    @Override
    public List<BusBookingDTO> getAllBookings() {

        return busRepository.findAll()
                .stream()
                .map(this::convertToDTO)
                .collect(Collectors.toList());
    }

    @Override
    public BusBookingDTO getBookingById(Integer id) {

        BusBooking booking = busRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Booking not found"));

        return convertToDTO(booking);
    }

    @Override
    public BusBookingDTO updateBooking(Integer id, BusBookingDTO bookingDTO) {

        BusBooking existingBooking = busRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Booking not found"));

        validateBooking(bookingDTO, id);

        BusBooking booking = convertToEntity(bookingDTO);
        booking.setBookingID(id);

        BusBooking updatedBooking = busRepository.save(booking);

        return convertToDTO(updatedBooking);
    }

    @Override
    public void deleteBooking(Integer id) {

        if (!busRepository.existsById(id)) {
            throw new RuntimeException("Booking not found");
        }

        busRepository.deleteById(id);
    }

    @Override
    public List<BusBookingDTO> getBookingsByRoute(
            String source, String destination) {

        return busRepository
                .findBySourceIgnoreCaseAndDestinationIgnoreCase(source, destination)
                .stream()
                .map(this::convertToDTO)
                .collect(Collectors.toList());
    }

    @Override
    public List<BusBookingDTO> getBookingsByDate(LocalDate travelDate) {

        return busRepository.findByTravelDate(travelDate)
                .stream()
                .map(this::convertToDTO)
                .collect(Collectors.toList());
    }

    @Override
    public List<BusBookingDTO> getBookingsByPassenger(String passengerName) {

        return busRepository.findByPassengerNameIgnoreCase(passengerName)
                .stream()
                .map(this::convertToDTO)
                .collect(Collectors.toList());
    }

    private void validateBooking(BusBookingDTO dto, Integer currentBookingId) {

        if (dto.getSource() == null || dto.getDestination() == null
                || dto.getSource().trim().equalsIgnoreCase(dto.getDestination().trim())) {
            throw new IllegalArgumentException(
                    "Source and destination must be different");
        }

        if (dto.getSeatNumber() == null
                || dto.getSeatNumber() < 1 || dto.getSeatNumber() > 50) {
            throw new IllegalArgumentException(
                    "Seat number must be between 1 and 50");
        }

        if (dto.getTravelDate() == null
                || dto.getTravelDate().isBefore(LocalDate.now())) {
            throw new IllegalArgumentException(
                    "Travel date must be today or in the future");
        }

        if (dto.getBusNumber() == null || dto.getBusNumber().trim().isEmpty()) {
            throw new IllegalArgumentException("Bus number is required");
        }

        List<BusBooking> existingBookings =
                busRepository.findByBusNumberAndTravelDateAndSeatNumber(
                        dto.getBusNumber(), dto.getTravelDate(), dto.getSeatNumber());

        boolean seatAlreadyBooked = existingBookings.stream()
                .anyMatch(booking ->
                        currentBookingId == null
                        || !booking.getBookingID().equals(currentBookingId));

        if (seatAlreadyBooked) {
            throw new IllegalArgumentException(
                    "This seat is already booked for this bus and date");
        }
    }

    private BusBooking convertToEntity(BusBookingDTO dto) {

        BusBooking booking = new BusBooking();

        booking.setPassengerName(dto.getPassengerName());
        booking.setBusNumber(dto.getBusNumber());
        booking.setSource(dto.getSource());
        booking.setDestination(dto.getDestination());
        booking.setTravelDate(dto.getTravelDate());
        booking.setSeatNumber(dto.getSeatNumber());
        booking.setTicketFare(dto.getTicketFare());

        return booking;
    }

    private BusBookingDTO convertToDTO(BusBooking booking) {

        BusBookingDTO dto = new BusBookingDTO();

        dto.setBookingID(booking.getBookingID());
        dto.setPassengerName(booking.getPassengerName());
        dto.setBusNumber(booking.getBusNumber());
        dto.setSource(booking.getSource());
        dto.setDestination(booking.getDestination());
        dto.setTravelDate(booking.getTravelDate());
        dto.setSeatNumber(booking.getSeatNumber());
        dto.setTicketFare(booking.getTicketFare());

        return dto;
    }
}
