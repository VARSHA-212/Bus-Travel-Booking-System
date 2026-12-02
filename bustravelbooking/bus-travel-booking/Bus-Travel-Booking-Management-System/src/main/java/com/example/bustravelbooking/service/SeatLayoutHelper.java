package com.example.bustravelbooking.service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.example.bustravelbooking.dto.SeatMapResponseDTO.SeatInfoDTO;
import com.example.bustravelbooking.entity.Bus;

@Component
public class SeatLayoutHelper {

    public boolean isSleeperLayout(Bus bus) {
        String type = bus.getBusType() == null ? "" : bus.getBusType().toLowerCase();
        return type.contains("sleeper") && !type.contains("semi");
    }

    public List<SeatInfoDTO> buildLayout(Bus bus, Set<String> bookedSeatSet) {
        int totalSeats = bus.getTotalSeats() != null ? bus.getTotalSeats() : 40;
        List<SeatInfoDTO> seats = new ArrayList<>(totalSeats);
        boolean sleeper = isSleeperLayout(bus);

        if (sleeper) {
            int colsPerRow = 3;
            int lowerCount = (int) Math.ceil(totalSeats / 2.0);
            int lowerRows = (int) Math.ceil(lowerCount / (double) colsPerRow);

            int created = 0;
            for (int r = 0; r < lowerRows && created < lowerCount; r++) {
                char rowChar = (char) ('A' + r);
                for (int c = 1; c <= colsPerRow && created < lowerCount; c++) {
                    String seatNo = rowChar + String.valueOf(c);
                    seats.add(new SeatInfoDTO(
                            seatNo,
                            "LOWER",
                            "SLEEPER",
                            r,
                            c,
                            bookedSeatSet.contains(seatNo.toUpperCase())
                    ));
                    created++;
                }
            }

            int upperCount = totalSeats - lowerCount;
            int upperRows = (int) Math.ceil(upperCount / (double) colsPerRow);
            int upperCreated = 0;
            for (int r = 0; r < upperRows && upperCreated < upperCount; r++) {
                char rowChar = (char) ('A' + lowerRows + r);
                for (int c = 1; c <= colsPerRow && upperCreated < upperCount; c++) {
                    String seatNo = rowChar + String.valueOf(c);
                    seats.add(new SeatInfoDTO(
                            seatNo,
                            "UPPER",
                            "SLEEPER",
                            r,
                            c,
                            bookedSeatSet.contains(seatNo.toUpperCase())
                    ));
                    upperCreated++;
                }
            }
        } else {
            int colsPerRow = 4;
            int rows = (int) Math.ceil(totalSeats / (double) colsPerRow);
            int created = 0;
            for (int r = 0; r < rows && created < totalSeats; r++) {
                char rowChar = (char) ('A' + r);
                for (int c = 1; c <= colsPerRow && created < totalSeats; c++) {
                    String seatNo = rowChar + String.valueOf(c);
                    seats.add(new SeatInfoDTO(
                            seatNo,
                            "MAIN",
                            "SEATER",
                            r,
                            c,
                            bookedSeatSet.contains(seatNo.toUpperCase())
                    ));
                    created++;
                }
            }
        }
        return seats;
    }

    public Set<String> getValidSeatNumbers(Bus bus) {
        List<SeatInfoDTO> layout = buildLayout(bus, Set.of());
        Set<String> valid = new LinkedHashSet<>();
        for (SeatInfoDTO s : layout) {
            valid.add(s.getSeatNumber().toUpperCase());
        }
        return valid;
    }
}
