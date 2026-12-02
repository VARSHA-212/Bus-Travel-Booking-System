package com.example.bustravelbooking.config;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.example.bustravelbooking.entity.*;
import com.example.bustravelbooking.repository.*;
import com.example.bustravelbooking.service.PasswordHasher;

@Component
public class DataInitializer implements CommandLineRunner {

    private final AdminUserRepository adminUserRepository;
    private final BusCatalogRepository busCatalogRepository;
    private final TicketBookingRepository ticketBookingRepository;
    private final BookedSeatRepository bookedSeatRepository;
    private final BusRepository legacyBusRepository;
    private final PasswordHasher passwordHasher;

    public DataInitializer(
            AdminUserRepository adminUserRepository,
            BusCatalogRepository busCatalogRepository,
            TicketBookingRepository ticketBookingRepository,
            BookedSeatRepository bookedSeatRepository,
            BusRepository legacyBusRepository,
            PasswordHasher passwordHasher) {
        this.adminUserRepository = adminUserRepository;
        this.busCatalogRepository = busCatalogRepository;
        this.ticketBookingRepository = ticketBookingRepository;
        this.bookedSeatRepository = bookedSeatRepository;
        this.legacyBusRepository = legacyBusRepository;
        this.passwordHasher = passwordHasher;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedDefaultAdmin();
        seedInitialBuses();
        importLegacyBookingsIfNeeded();
    }

    private void seedDefaultAdmin() {
        if (adminUserRepository.count() == 0) {
            AdminUser admin = new AdminUser();
            admin.setUsername("admin");
            admin.setPasswordHash(passwordHasher.hash("admin123"));
            admin.setFullName("System Administrator");
            admin.setRole("ADMIN");
            adminUserRepository.save(admin);
        }
    }

    private void seedInitialBuses() {
        if (busCatalogRepository.count() > 0) {
            return;
        }
        List<Bus> initialBuses = List.of(
                createBus("KA-19-AB-2024", "KSRTC Airavat Club", "AC Seater", "Mysore", "Bangalore",
                        LocalTime.of(6, 30), LocalTime.of(9, 45), "3h 15m",
                        "Mysore Suburban Bus Stand", "Majestic Terminal, Bangalore", 40, new BigDecimal("750.00"),
                        "AC, WiFi, Water Bottle, Charging Point, Live GPS"),
                createBus("KA-45-RR-2028", "VRL Travels", "Non-AC Seater", "Mysore", "Bangalore",
                        LocalTime.of(9, 0), LocalTime.of(12, 30), "3h 30m",
                        "K.R. Circle Pickup, Mysore", "Satellite Bus Stand, Bangalore", 40, new BigDecimal("600.00"),
                        "Push-back Seats, Reading Light, Live GPS"),
                createBus("KA-09-EV-7741", "GreenLine Express", "Volvo Multi-Axle AC", "Mysore", "Bangalore",
                        LocalTime.of(16, 15), LocalTime.of(19, 15), "3h 00m",
                        "Hootagalli Circle, Mysore", "Electronic City Phase 1, Bangalore", 40, new BigDecimal("890.00"),
                        "AC, WiFi, Snacks, Charging Point, Recliner"),
                createBus("KA-01-MG-5501", "SRS Travels", "AC Sleeper", "Bangalore", "Mysore",
                        LocalTime.of(7, 15), LocalTime.of(10, 30), "3h 15m",
                        "Majestic Terminal, Bangalore", "Mysore Suburban Bus Stand", 30, new BigDecimal("780.00"),
                        "AC, Blanket, Pillow, Charging Point, Live GPS"),
                createBus("KA-32-AD-2024", "Sugama Tourist", "AC Sleeper", "Koppal", "Bangalore",
                        LocalTime.of(21, 30), LocalTime.of(5, 45), "8h 15m",
                        "Koppal Central Bus Stand", "Yeshwanthpur Terminal, Bangalore", 30, new BigDecimal("950.00"),
                        "AC, Blanket, Reading Light, Charging Point"),
                createBus("KA-37-KP-4102", "VRL Logistics Bus", "Non-AC Sleeper", "Koppal", "Bangalore",
                        LocalTime.of(22, 15), LocalTime.of(6, 45), "8h 30m",
                        "Ashok Circle, Koppal", "Majestic Terminal, Bangalore", 30, new BigDecimal("720.00"),
                        "Blanket, Charging Point, Live GPS"),
                createBus("KA-01-HY-8820", "Orange Tours & Travels", "AC Sleeper", "Bangalore", "Hyderabad",
                        LocalTime.of(21, 0), LocalTime.of(6, 30), "9h 30m",
                        "Madiwala Pickup Hub, Bangalore", "Lakdikapul, Hyderabad", 30, new BigDecimal("1250.00"),
                        "AC, WiFi, Blanket, Water Bottle, Live GPS"),
                createBus("TS-09-UB-3310", "Morning Star Travels", "Volvo Multi-Axle AC", "Bangalore", "Hyderabad",
                        LocalTime.of(22, 30), LocalTime.of(7, 15), "8h 45m",
                        "Hebbal Flyover, Bangalore", "Gachibowli Circle, Hyderabad", 40, new BigDecimal("1100.00"),
                        "AC, WiFi, Recliner, Charging Point, Live GPS"),
                createBus("TS-09-UB-3311", "Orange Tours & Travels", "AC Sleeper", "Hyderabad", "Bangalore",
                        LocalTime.of(21, 30), LocalTime.of(6, 45), "9h 15m",
                        "Ameerpet Terminal, Hyderabad", "Majestic Terminal, Bangalore", 30, new BigDecimal("1250.00"),
                        "AC, WiFi, Blanket, Charging Point, Live GPS"),
                createBus("TN-01-CH-9021", "Parveen Travels", "AC Seater", "Bangalore", "Chennai",
                        LocalTime.of(23, 0), LocalTime.of(5, 30), "6h 30m",
                        "Silk Board Junction, Bangalore", "Koyambedu CMBT, Chennai", 40, new BigDecimal("850.00"),
                        "AC, Water Bottle, Charging Point, Live GPS"),
                createBus("TN-01-CH-9022", "KPN Travels", "AC Sleeper", "Chennai", "Bangalore",
                        LocalTime.of(22, 15), LocalTime.of(5, 0), "6h 45m",
                        "Koyambedu CMBT, Chennai", "Electronic City, Bangalore", 30, new BigDecimal("980.00"),
                        "AC, Blanket, Pillow, Live GPS"),
                createBus("MH-12-PM-6010", "Neeta Tours & Travels", "AC Seater", "Pune", "Mumbai",
                        LocalTime.of(7, 0), LocalTime.of(10, 30), "3h 30m",
                        "Wakad Highway Stop, Pune", "Dadar TT Circle, Mumbai", 40, new BigDecimal("550.00"),
                        "AC, WiFi, Charging Point, Express Highway"),
                createBus("MH-01-MP-6011", "Purple Metrolink", "Volvo Multi-Axle AC", "Mumbai", "Pune",
                        LocalTime.of(17, 30), LocalTime.of(21, 0), "3h 30m",
                        "Bandra East Hub, Mumbai", "Shivajinagar Stand, Pune", 40, new BigDecimal("620.00"),
                        "AC, WiFi, Water Bottle, Live GPS"),
                createBus("GA-01-BG-7120", "Paulo Travels", "AC Sleeper", "Bangalore", "Goa",
                        LocalTime.of(20, 0), LocalTime.of(8, 30), "12h 30m",
                        "Majestic Terminal, Bangalore", "Panjim Kadamba Stand, Goa", 30, new BigDecimal("1450.00"),
                        "AC, Blanket, WiFi, Charging Point, Live GPS")
        );
        busCatalogRepository.saveAll(initialBuses);
    }

    private void importLegacyBookingsIfNeeded() {
        if (ticketBookingRepository.count() > 0) {
            return;
        }
        List<BusBooking> legacyList = legacyBusRepository.findAll();
        if (legacyList.isEmpty()) {
            return;
        }
        int seq = 1;
        for (BusBooking lb : legacyList) {
            Bus bus = busCatalogRepository.findByBusNumberIgnoreCase(lb.getBusNumber())
                    .orElse(null);
            if (bus == null) {
                continue;
            }
            String seatCode = "A" + Math.max(1, Math.min(4, lb.getSeatNumber() != null ? lb.getSeatNumber() : 1));
            LocalDate journeyDate = lb.getTravelDate() != null ? lb.getTravelDate() : LocalDate.now().plusDays(1);

            TicketBooking tb = new TicketBooking();
            tb.setBookingCode("ROLEG" + String.format("%04d", seq++));
            tb.setBus(bus);
            tb.setPrimaryPassengerName(lb.getPassengerName());
            tb.setMobileNumber("9876543210");
            tb.setEmail("passenger" + lb.getBookingID() + "@routeone.in");
            tb.setSource(bus.getSource());
            tb.setDestination(bus.getDestination());
            tb.setJourneyDate(journeyDate);
            tb.setPricePerSeat(lb.getTicketFare() != null ? lb.getTicketFare() : bus.getFare());
            tb.setNumberOfPassengers(1);
            tb.setTotalAmount(lb.getTicketFare() != null ? lb.getTicketFare() : bus.getFare());
            tb.setSeatNumbers(seatCode);
            tb.setStatus(BookingStatus.CONFIRMED);
            tb.setBookingDate(LocalDateTime.now());
            tb.setUpdatedAt(LocalDateTime.now());

            BookingPassenger pax = new BookingPassenger();
            pax.setBooking(tb);
            pax.setFullName(lb.getPassengerName());
            pax.setAge(26);
            pax.setGender("Other");
            pax.setSeatNumber(seatCode);
            tb.getPassengers().add(pax);

            TicketBooking saved = ticketBookingRepository.save(tb);

            boolean alreadyOccupied = bookedSeatRepository.findByBusIdAndJourneyDate(bus.getId(), journeyDate)
                    .stream().anyMatch(bs -> bs.getSeatNumber().equalsIgnoreCase(seatCode));
            if (!alreadyOccupied) {
                BookedSeat bs = new BookedSeat();
                bs.setBus(bus);
                bs.setBooking(saved);
                bs.setJourneyDate(journeyDate);
                bs.setSeatNumber(seatCode);
                bookedSeatRepository.save(bs);
            }
        }
    }

    private Bus createBus(
            String busNumber,
            String operatorName,
            String busType,
            String source,
            String destination,
            LocalTime departureTime,
            LocalTime arrivalTime,
            String duration,
            String boardingPoint,
            String droppingPoint,
            int totalSeats,
            BigDecimal fare,
            String amenities) {
        Bus b = new Bus();
        b.setBusNumber(busNumber);
        b.setOperatorName(operatorName);
        b.setBusType(busType);
        b.setSource(source);
        b.setDestination(destination);
        b.setDepartureTime(departureTime);
        b.setArrivalTime(arrivalTime);
        b.setDuration(duration);
        b.setBoardingPoint(boardingPoint);
        b.setDroppingPoint(droppingPoint);
        b.setTotalSeats(totalSeats);
        b.setFare(fare);
        b.setAmenities(amenities);
        b.setActive(Boolean.TRUE);
        return b;
    }
}
