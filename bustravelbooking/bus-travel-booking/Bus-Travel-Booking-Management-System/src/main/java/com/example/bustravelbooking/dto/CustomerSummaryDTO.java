package com.example.bustravelbooking.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public class CustomerSummaryDTO {

    private String primaryName;
    private String mobileNumber;
    private String email;
    private long totalBookings;
    private long confirmedBookings;
    private long cancelledBookings;
    private long totalPassengers;
    private BigDecimal totalSpent;
    private LocalDate lastJourneyDate;

    public String getPrimaryName() {
        return primaryName;
    }

    public void setPrimaryName(String primaryName) {
        this.primaryName = primaryName;
    }

    public String getMobileNumber() {
        return mobileNumber;
    }

    public void setMobileNumber(String mobileNumber) {
        this.mobileNumber = mobileNumber;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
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

    public BigDecimal getTotalSpent() {
        return totalSpent;
    }

    public void setTotalSpent(BigDecimal totalSpent) {
        this.totalSpent = totalSpent;
    }

    public LocalDate getLastJourneyDate() {
        return lastJourneyDate;
    }

    public void setLastJourneyDate(LocalDate lastJourneyDate) {
        this.lastJourneyDate = lastJourneyDate;
    }
}
