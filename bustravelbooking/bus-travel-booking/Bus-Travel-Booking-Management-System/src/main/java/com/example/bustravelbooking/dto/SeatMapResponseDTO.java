package com.example.bustravelbooking.dto;

import java.time.LocalDate;
import java.util.List;

public class SeatMapResponseDTO {

    private BusResponseDTO bus;
    private LocalDate journeyDate;
    private Integer totalSeats;
    private Integer availableSeats;
    private List<String> bookedSeats;
    private List<SeatInfoDTO> seats;

    public static class SeatInfoDTO {
        private String seatNumber;
        private String deck;
        private String seatType;
        private int rowIndex;
        private int colIndex;
        private boolean booked;

        public SeatInfoDTO() {
        }

        public SeatInfoDTO(String seatNumber, String deck, String seatType, int rowIndex, int colIndex, boolean booked) {
            this.seatNumber = seatNumber;
            this.deck = deck;
            this.seatType = seatType;
            this.rowIndex = rowIndex;
            this.colIndex = colIndex;
            this.booked = booked;
        }

        public String getSeatNumber() {
            return seatNumber;
        }

        public void setSeatNumber(String seatNumber) {
            this.seatNumber = seatNumber;
        }

        public String getDeck() {
            return deck;
        }

        public void setDeck(String deck) {
            this.deck = deck;
        }

        public String getSeatType() {
            return seatType;
        }

        public void setSeatType(String seatType) {
            this.seatType = seatType;
        }

        public int getRowIndex() {
            return rowIndex;
        }

        public void setRowIndex(int rowIndex) {
            this.rowIndex = rowIndex;
        }

        public int getColIndex() {
            return colIndex;
        }

        public void setColIndex(int colIndex) {
            this.colIndex = colIndex;
        }

        public boolean isBooked() {
            return booked;
        }

        public void setBooked(boolean booked) {
            this.booked = booked;
        }
    }

    public BusResponseDTO getBus() {
        return bus;
    }

    public void setBus(BusResponseDTO bus) {
        this.bus = bus;
    }

    public LocalDate getJourneyDate() {
        return journeyDate;
    }

    public void setJourneyDate(LocalDate journeyDate) {
        this.journeyDate = journeyDate;
    }

    public Integer getTotalSeats() {
        return totalSeats;
    }

    public void setTotalSeats(Integer totalSeats) {
        this.totalSeats = totalSeats;
    }

    public Integer getAvailableSeats() {
        return availableSeats;
    }

    public void setAvailableSeats(Integer availableSeats) {
        this.availableSeats = availableSeats;
    }

    public List<String> getBookedSeats() {
        return bookedSeats;
    }

    public void setBookedSeats(List<String> bookedSeats) {
        this.bookedSeats = bookedSeats;
    }

    public List<SeatInfoDTO> getSeats() {
        return seats;
    }

    public void setSeats(List<SeatInfoDTO> seats) {
        this.seats = seats;
    }
}
