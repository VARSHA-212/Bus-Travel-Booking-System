package com.example.bustravelbooking.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.example.bustravelbooking.entity.BookingStatus;
import com.example.bustravelbooking.entity.TicketBooking;

@Repository
public interface TicketBookingRepository
        extends JpaRepository<TicketBooking, Long>, JpaSpecificationExecutor<TicketBooking> {

    Optional<TicketBooking> findByBookingCodeIgnoreCase(String bookingCode);

    boolean existsByBookingCode(String bookingCode);

    List<TicketBooking> findAllByOrderByBookingDateDesc();

    List<TicketBooking> findByMobileNumberOrderByBookingDateDesc(String mobileNumber);

    List<TicketBooking> findByEmailIgnoreCaseOrderByBookingDateDesc(String email);

    List<TicketBooking> findByMobileNumberOrEmailIgnoreCaseOrderByBookingDateDesc(
            String mobileNumber, String email);

    long countByStatus(BookingStatus status);

    @Query("SELECT COALESCE(SUM(tb.numberOfPassengers), 0) FROM TicketBooking tb")
    long sumTotalPassengers();

    @Query("SELECT COALESCE(SUM(tb.numberOfPassengers), 0) FROM TicketBooking tb WHERE tb.status = :status")
    long sumPassengersByStatus(@Param("status") BookingStatus status);

    @Query("SELECT COALESCE(SUM(tb.totalAmount), 0) FROM TicketBooking tb WHERE tb.status = com.example.bustravelbooking.entity.BookingStatus.CONFIRMED")
    BigDecimal sumConfirmedRevenue();
}
