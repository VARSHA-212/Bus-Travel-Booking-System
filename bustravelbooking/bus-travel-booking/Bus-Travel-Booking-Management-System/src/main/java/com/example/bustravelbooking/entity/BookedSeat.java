package com.example.bustravelbooking.entity;

import java.time.LocalDate;

import jakarta.persistence.*;

@Entity
@Table(
    name = "booked_seats",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_bus_date_seat",
        columnNames = {"bus_id", "journey_date", "seat_number"}
    )
)
public class BookedSeat {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bus_id", nullable = false)
    private Bus bus;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = false)
    private TicketBooking booking;

    @Column(name = "journey_date", nullable = false)
    private LocalDate journeyDate;

    @Column(name = "seat_number", nullable = false, length = 15)
    private String seatNumber;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Bus getBus() {
        return bus;
    }

    public void setBus(Bus bus) {
        this.bus = bus;
    }

    public TicketBooking getBooking() {
        return booking;
    }

    public void setBooking(TicketBooking booking) {
        this.booking = booking;
    }

    public LocalDate getJourneyDate() {
        return journeyDate;
    }

    public void setJourneyDate(LocalDate journeyDate) {
        this.journeyDate = journeyDate;
    }

    public String getSeatNumber() {
        return seatNumber;
    }

    public void setSeatNumber(String seatNumber) {
        this.seatNumber = seatNumber;
    }
}
