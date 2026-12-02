package com.example.bustravelbooking.repository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.bustravelbooking.entity.BookedSeat;

@Repository
public interface BookedSeatRepository extends JpaRepository<BookedSeat, Long> {

    List<BookedSeat> findByBusIdAndJourneyDate(Long busId, LocalDate journeyDate);

    long countByBusIdAndJourneyDate(Long busId, LocalDate journeyDate);

    @Modifying
    @Query("DELETE FROM BookedSeat bs WHERE bs.booking.id = :bookingId")
    void deleteByBookingId(@Param("bookingId") Long bookingId);

    boolean existsByBusId(Long busId);
}
