package com.example.bustravelbooking.dto;

import java.math.BigDecimal;
import java.util.List;

public class DashboardStatsDTO {

    private long totalBookings;
    private long confirmedBookings;
    private long cancelledBookings;
    private long totalPassengers;
    private long confirmedPassengers;
    private long totalAvailableBuses;
    private long totalSeatsBooked;
    private BigDecimal totalRevenue;
    private List<RouteStatDTO> topRoutes;
    private List<DailyStatDTO> dailyBookings;

    public static class RouteStatDTO {
        private String route;
        private long bookingCount;
        private long passengerCount;
        private BigDecimal revenue;

        public RouteStatDTO() {
        }

        public RouteStatDTO(String route, long bookingCount, long passengerCount, BigDecimal revenue) {
            this.route = route;
            this.bookingCount = bookingCount;
            this.passengerCount = passengerCount;
            this.revenue = revenue;
        }

        public String getRoute() {
            return route;
        }

        public void setRoute(String route) {
            this.route = route;
        }

        public long getBookingCount() {
            return bookingCount;
        }

        public void setBookingCount(long bookingCount) {
            this.bookingCount = bookingCount;
        }

        public long getPassengerCount() {
            return passengerCount;
        }

        public void setPassengerCount(long passengerCount) {
            this.passengerCount = passengerCount;
        }

        public BigDecimal getRevenue() {
            return revenue;
        }

        public void setRevenue(BigDecimal revenue) {
            this.revenue = revenue;
        }
    }

    public static class DailyStatDTO {
        private String date;
        private long bookings;
        private long seats;

        public DailyStatDTO() {
        }

        public DailyStatDTO(String date, long bookings, long seats) {
            this.date = date;
            this.bookings = bookings;
            this.seats = seats;
        }

        public String getDate() {
            return date;
        }

        public void setDate(String date) {
            this.date = date;
        }

        public long getBookings() {
            return bookings;
        }

        public void setBookings(long bookings) {
            this.bookings = bookings;
        }

        public long getSeats() {
            return seats;
        }

        public void setSeats(long seats) {
            this.seats = seats;
        }
    }

    public long getTotalBookings() {
        return totalBookings;
    }

    public void setTotalBookings(long totalBookings) {
        this.totalBookings = totalBookings;
    }

    public long getConfirmedBookings() {
        return confirmedBookings;
    }

    public void setConfirmedBookings(long confirmedBookings) {
        this.confirmedBookings = confirmedBookings;
    }

    public long getCancelledBookings() {
        return cancelledBookings;
    }

    public void setCancelledBookings(long cancelledBookings) {
        this.cancelledBookings = cancelledBookings;
    }

    public long getTotalPassengers() {
        return totalPassengers;
    }

    public void setTotalPassengers(long totalPassengers) {
        this.totalPassengers = totalPassengers;
    }

    public long getConfirmedPassengers() {
        return confirmedPassengers;
    }

    public void setConfirmedPassengers(long confirmedPassengers) {
        this.confirmedPassengers = confirmedPassengers;
    }

    public long getTotalAvailableBuses() {
        return totalAvailableBuses;
    }

    public void setTotalAvailableBuses(long totalAvailableBuses) {
        this.totalAvailableBuses = totalAvailableBuses;
    }

    public long getTotalSeatsBooked() {
        return totalSeatsBooked;
    }

    public void setTotalSeatsBooked(long totalSeatsBooked) {
        this.totalSeatsBooked = totalSeatsBooked;
    }

    public BigDecimal getTotalRevenue() {
        return totalRevenue;
    }

    public void setTotalRevenue(BigDecimal totalRevenue) {
        this.totalRevenue = totalRevenue;
    }

    public List<RouteStatDTO> getTopRoutes() {
        return topRoutes;
    }

    public void setTopRoutes(List<RouteStatDTO> topRoutes) {
        this.topRoutes = topRoutes;
    }

    public List<DailyStatDTO> getDailyBookings() {
        return dailyBookings;
    }

    public void setDailyBookings(List<DailyStatDTO> dailyBookings) {
        this.dailyBookings = dailyBookings;
    }
}
