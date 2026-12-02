
package com.example.bustravelbooking.service;

import java.time.LocalDate;
import java.util.List;

import com.example.bustravelbooking.dto.BusBookingDTO;

public interface BusBookingService {

    BusBookingDTO addBooking(BusBookingDTO bookingDTO);

    List<BusBookingDTO> getAllBookings();

    BusBookingDTO getBookingById(Integer id);

    BusBookingDTO updateBooking(Integer id, BusBookingDTO bookingDTO);

    void deleteBooking(Integer id);

    List<BusBookingDTO> getBookingsByRoute(String source, String destination);

    List<BusBookingDTO> getBookingsByDate(LocalDate travelDate);

    List<BusBookingDTO> getBookingsByPassenger(String passengerName);
}
