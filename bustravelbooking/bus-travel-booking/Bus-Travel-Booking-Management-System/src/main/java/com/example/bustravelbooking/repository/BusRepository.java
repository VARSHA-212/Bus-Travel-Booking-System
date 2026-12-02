package com.example.bustravelbooking.repository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.example.bustravelbooking.entity.BusBooking;

@Repository
public interface BusRepository extends JpaRepository<BusBooking, Integer> {

    List<BusBooking> findBySourceIgnoreCaseAndDestinationIgnoreCase(
            String source, String destination);

    List<BusBooking> findByTravelDate(LocalDate travelDate);

    List<BusBooking> findByPassengerNameIgnoreCase(String passengerName);

    // Checks whether a seat is already booked for a bus on a particular date
    List<BusBooking> findByBusNumberAndTravelDateAndSeatNumber(
            String busNumber, LocalDate travelDate, Integer seatNumber);
}