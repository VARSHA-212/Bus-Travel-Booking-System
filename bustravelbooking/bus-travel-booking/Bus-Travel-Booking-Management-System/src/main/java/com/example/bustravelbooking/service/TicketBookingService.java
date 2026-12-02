package com.example.bustravelbooking.service;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.bustravelbooking.dto.*;
import com.example.bustravelbooking.dto.DashboardStatsDTO.DailyStatDTO;
import com.example.bustravelbooking.dto.DashboardStatsDTO.RouteStatDTO;
import com.example.bustravelbooking.entity.*;
import com.example.bustravelbooking.exception.ResourceNotFoundException;
import com.example.bustravelbooking.exception.SeatConflictException;
import com.example.bustravelbooking.repository.BookedSeatRepository;
import com.example.bustravelbooking.repository.BusCatalogRepository;
import com.example.bustravelbooking.repository.TicketBookingRepository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;

@Service
public class TicketBookingService {

    private static final String CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final TicketBookingRepository bookingRepository;
    private final BusCatalogRepository busCatalogRepository;
    private final BookedSeatRepository bookedSeatRepository;
    private final SeatLayoutHelper seatLayoutHelper;

    @PersistenceContext
    private EntityManager entityManager;

    public TicketBookingService(
            TicketBookingRepository bookingRepository,
            BusCatalogRepository busCatalogRepository,
            BookedSeatRepository bookedSeatRepository,
            SeatLayoutHelper seatLayoutHelper) {
        this.bookingRepository = bookingRepository;
        this.busCatalogRepository = busCatalogRepository;
        this.bookedSeatRepository = bookedSeatRepository;
        this.seatLayoutHelper = seatLayoutHelper;
    }

    @Transactional
    public TicketBookingResponseDTO createBooking(BookingCreateRequestDTO request) {
        if (request.getJourneyDate() == null || request.getJourneyDate().isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Journey date must be today or in the future");
        }
        if (request.getPassengers() == null || request.getPassengers().isEmpty()) {
            throw new IllegalArgumentException("At least one passenger must be provided");
        }

        // Lock bus row to serialize concurrent bookings for the same bus
        Bus bus = busCatalogRepository.findByIdForUpdate(request.getBusId())
                .orElseThrow(() -> new ResourceNotFoundException("Selected bus not found"));

        if (!Boolean.TRUE.equals(bus.getActive())) {
            throw new IllegalArgumentException("This bus is currently inactive and cannot accept bookings");
        }

        List<String> requestedSeats = validateAndNormalizeSeats(bus, request.getPassengers());
        ensureSeatsAvailable(bus.getId(), request.getJourneyDate(), requestedSeats, null);

        TicketBooking booking = new TicketBooking();
        booking.setBookingCode(generateUniqueBookingCode());
        booking.setBus(bus);
        booking.setSource(bus.getSource());
        booking.setDestination(bus.getDestination());
        booking.setJourneyDate(request.getJourneyDate());
        booking.setPrimaryPassengerName(request.getPassengers().get(0).getFullName().trim());
        booking.setMobileNumber(request.getMobileNumber().trim());
        booking.setEmail(request.getEmail().trim());
        booking.setPricePerSeat(bus.getFare());
        booking.setNumberOfPassengers(request.getPassengers().size());
        booking.setTotalAmount(bus.getFare().multiply(BigDecimal.valueOf(request.getPassengers().size())));
        booking.setSeatNumbers(String.join(", ", requestedSeats));
        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setBookingDate(LocalDateTime.now());
        booking.setUpdatedAt(LocalDateTime.now());

        List<BookingPassenger> passengerEntities = buildPassengers(booking, request.getPassengers());
        booking.setPassengers(passengerEntities);

        TicketBooking saved = bookingRepository.save(booking);
        allocateSeats(bus, saved, request.getJourneyDate(), requestedSeats);
        entityManager.flush();

        return toResponseDTO(saved);
    }

    public TicketBookingResponseDTO getByBookingCode(String bookingCode) {
        TicketBooking booking = bookingRepository.findByBookingCodeIgnoreCase(bookingCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("No booking found with Booking ID / PNR: " + bookingCode));
        return toResponseDTO(booking);
    }

    public TicketBookingResponseDTO getById(Long id) {
        TicketBooking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found with ID: " + id));
        return toResponseDTO(booking);
    }

    public List<TicketBookingResponseDTO> lookupCustomerBookings(String query) {
        if (query == null || query.trim().isEmpty()) {
            throw new IllegalArgumentException("Please enter a Booking ID / PNR, mobile number, or email address");
        }
        String trimmed = query.trim();
        Optional<TicketBooking> byCode = bookingRepository.findByBookingCodeIgnoreCase(trimmed);
        if (byCode.isPresent()) {
            return List.of(toResponseDTO(byCode.get()));
        }

        List<TicketBooking> matches = bookingRepository
                .findByMobileNumberOrEmailIgnoreCaseOrderByBookingDateDesc(trimmed, trimmed);

        if (matches.isEmpty() && trimmed.matches("\\d+")) {
            Optional<TicketBooking> byId = bookingRepository.findById(Long.parseLong(trimmed));
            if (byId.isPresent()) {
                return List.of(toResponseDTO(byId.get()));
            }
        }

        return matches.stream().map(this::toResponseDTO).collect(Collectors.toList());
    }

    public List<TicketBookingResponseDTO> searchAdminBookings(
            String passengerName,
            String mobileNumber,
            String bookingId,
            String source,
            String destination,
            LocalDate journeyDate,
            LocalDate bookingDate,
            String status) {

        Specification<TicketBooking> spec = (root, query, cb) -> {
            query.distinct(true);
            List<Predicate> predicates = new ArrayList<>();

            if (passengerName != null && !passengerName.trim().isEmpty()) {
                String pattern = "%" + passengerName.trim().toLowerCase() + "%";
                Join<TicketBooking, BookingPassenger> paxJoin = root.join("passengers", JoinType.LEFT);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("primaryPassengerName")), pattern),
                        cb.like(cb.lower(paxJoin.get("fullName")), pattern)
                ));
            }

            if (mobileNumber != null && !mobileNumber.trim().isEmpty()) {
                String pattern = "%" + mobileNumber.trim() + "%";
                predicates.add(cb.like(root.get("mobileNumber"), pattern));
            }

            if (bookingId != null && !bookingId.trim().isEmpty()) {
                String clean = bookingId.trim();
                String pattern = "%" + clean.toLowerCase() + "%";
                if (clean.matches("\\d+")) {
                    predicates.add(cb.or(
                            cb.like(cb.lower(root.get("bookingCode")), pattern),
                            cb.equal(root.get("id"), Long.parseLong(clean))
                    ));
                } else {
                    predicates.add(cb.like(cb.lower(root.get("bookingCode")), pattern));
                }
            }

            if (source != null && !source.trim().isEmpty()) {
                predicates.add(cb.like(cb.lower(root.get("source")), "%" + source.trim().toLowerCase() + "%"));
            }

            if (destination != null && !destination.trim().isEmpty()) {
                predicates.add(cb.like(cb.lower(root.get("destination")), "%" + destination.trim().toLowerCase() + "%"));
            }

            if (journeyDate != null) {
                predicates.add(cb.equal(root.get("journeyDate"), journeyDate));
            }

            if (bookingDate != null) {
                LocalDateTime start = bookingDate.atStartOfDay();
                LocalDateTime end = bookingDate.plusDays(1).atStartOfDay();
                predicates.add(cb.greaterThanOrEqualTo(root.get("bookingDate"), start));
                predicates.add(cb.lessThan(root.get("bookingDate"), end));
            }

            if (status != null && !status.trim().isEmpty() && !"ALL".equalsIgnoreCase(status.trim())) {
                try {
                    BookingStatus parsed = BookingStatus.valueOf(status.trim().toUpperCase());
                    predicates.add(cb.equal(root.get("status"), parsed));
                } catch (IllegalArgumentException ignored) {
                    throw new IllegalArgumentException("Invalid booking status filter: " + status);
                }
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return bookingRepository.findAll(spec, Sort.by(Sort.Direction.DESC, "bookingDate"))
                .stream()
                .map(this::toResponseDTO)
                .collect(Collectors.toList());
    }

    @Transactional
    public TicketBookingResponseDTO updateBooking(Long id, BookingUpdateRequestDTO request) {
        TicketBooking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found with ID: " + id));

        Long targetBusId = request.getBusId() != null ? request.getBusId() : booking.getBus().getId();
        Bus targetBus = busCatalogRepository.findByIdForUpdate(targetBusId)
                .orElseThrow(() -> new ResourceNotFoundException("Target bus not found"));

        if (request.getJourneyDate() == null) {
            throw new IllegalArgumentException("Journey date is required");
        }
        if (booking.getStatus() == BookingStatus.CONFIRMED
                && !request.getJourneyDate().equals(booking.getJourneyDate())
                && request.getJourneyDate().isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("New journey date cannot be in the past");
        }

        List<String> requestedSeats = validateAndNormalizeSeats(targetBus, request.getPassengers());

        if (booking.getStatus() == BookingStatus.CONFIRMED) {
            // Release old seat reservations first so the booking can keep or swap its seats
            bookedSeatRepository.deleteByBookingId(booking.getId());
            booking.getBookedSeats().clear();
            entityManager.flush();

            ensureSeatsAvailable(targetBus.getId(), request.getJourneyDate(), requestedSeats, booking.getId());
        }

        booking.setBus(targetBus);
        booking.setSource(request.getSource() != null && !request.getSource().trim().isEmpty()
                ? request.getSource().trim() : targetBus.getSource());
        booking.setDestination(request.getDestination() != null && !request.getDestination().trim().isEmpty()
                ? request.getDestination().trim() : targetBus.getDestination());
        booking.setJourneyDate(request.getJourneyDate());
        booking.setMobileNumber(request.getMobileNumber().trim());
        booking.setEmail(request.getEmail().trim());
        booking.setPrimaryPassengerName(request.getPassengers().get(0).getFullName().trim());
        booking.setPricePerSeat(targetBus.getFare());
        booking.setNumberOfPassengers(request.getPassengers().size());
        booking.setTotalAmount(targetBus.getFare().multiply(BigDecimal.valueOf(request.getPassengers().size())));
        booking.setSeatNumbers(String.join(", ", requestedSeats));
        booking.setUpdatedAt(LocalDateTime.now());

        booking.getPassengers().clear();
        entityManager.flush();
        booking.getPassengers().addAll(buildPassengers(booking, request.getPassengers()));

        TicketBooking saved = bookingRepository.save(booking);

        if (saved.getStatus() == BookingStatus.CONFIRMED) {
            allocateSeats(targetBus, saved, request.getJourneyDate(), requestedSeats);
        }

        entityManager.flush();
        return toResponseDTO(saved);
    }

    @Transactional
    public TicketBookingResponseDTO updateCustomerBooking(String bookingCode, BookingUpdateRequestDTO request) {
        TicketBooking booking = bookingRepository.findByBookingCodeIgnoreCase(bookingCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found with Booking ID: " + bookingCode));
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new IllegalArgumentException("Only confirmed bookings can be edited");
        }
        if (booking.getJourneyDate().isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Past journey bookings cannot be edited");
        }
        return updateBooking(booking.getId(), request);
    }

    @Transactional
    public void deleteCustomerBooking(String bookingCode) {
        TicketBooking booking = bookingRepository.findByBookingCodeIgnoreCase(bookingCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found with Booking ID: " + bookingCode));
        deleteBookingPermanently(booking.getId());
    }

    @Transactional
    public TicketBookingResponseDTO cancelBookingById(Long id) {
        TicketBooking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found with ID: " + id));
        return performCancel(booking);
    }

    @Transactional
    public TicketBookingResponseDTO cancelBookingByCode(String bookingCode, String verificationContact) {
        TicketBooking booking = bookingRepository.findByBookingCodeIgnoreCase(bookingCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found with Booking ID: " + bookingCode));

        if (verificationContact != null && !verificationContact.trim().isEmpty()) {
            String contact = verificationContact.trim();
            boolean matchesMobile = booking.getMobileNumber().equalsIgnoreCase(contact);
            boolean matchesEmail = booking.getEmail().equalsIgnoreCase(contact);
            if (!matchesMobile && !matchesEmail) {
                throw new IllegalArgumentException("Contact verification failed for this booking");
            }
        }
        return performCancel(booking);
    }

    private TicketBookingResponseDTO performCancel(TicketBooking booking) {
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            throw new IllegalArgumentException("This booking is already cancelled");
        }
        booking.setStatus(BookingStatus.CANCELLED);
        booking.setUpdatedAt(LocalDateTime.now());
        bookedSeatRepository.deleteByBookingId(booking.getId());
        booking.getBookedSeats().clear();
        TicketBooking saved = bookingRepository.save(booking);
        entityManager.flush();
        return toResponseDTO(saved);
    }

    @Transactional
    public void deleteBookingPermanently(Long id) {
        TicketBooking booking = bookingRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found with ID: " + id));
        bookedSeatRepository.deleteByBookingId(booking.getId());
        bookingRepository.delete(booking);
    }

    public DashboardStatsDTO getDashboardStats() {
        DashboardStatsDTO stats = new DashboardStatsDTO();
        stats.setTotalBookings(bookingRepository.count());
        stats.setConfirmedBookings(bookingRepository.countByStatus(BookingStatus.CONFIRMED));
        stats.setCancelledBookings(bookingRepository.countByStatus(BookingStatus.CANCELLED));
        stats.setTotalPassengers(bookingRepository.sumTotalPassengers());
        stats.setConfirmedPassengers(bookingRepository.sumPassengersByStatus(BookingStatus.CONFIRMED));
        stats.setTotalAvailableBuses(busCatalogRepository.countByActiveTrue());
        stats.setTotalSeatsBooked(bookedSeatRepository.count());
        stats.setTotalRevenue(bookingRepository.sumConfirmedRevenue());

        List<TicketBooking> allBookings = bookingRepository.findAllByOrderByBookingDateDesc();

        // Top routes aggregation from real DB records
        Map<String, List<TicketBooking>> byRoute = allBookings.stream()
                .collect(Collectors.groupingBy(b -> b.getSource() + " → " + b.getDestination()));

        List<RouteStatDTO> topRoutes = byRoute.entrySet().stream()
                .map(entry -> {
                    long count = entry.getValue().size();
                    long pax = entry.getValue().stream().mapToLong(TicketBooking::getNumberOfPassengers).sum();
                    BigDecimal rev = entry.getValue().stream()
                            .filter(b -> b.getStatus() == BookingStatus.CONFIRMED)
                            .map(TicketBooking::getTotalAmount)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    return new RouteStatDTO(entry.getKey(), count, pax, rev);
                })
                .sorted((a, b) -> Long.compare(b.getBookingCount(), a.getBookingCount()))
                .limit(6)
                .collect(Collectors.toList());
        stats.setTopRoutes(topRoutes);

        // Daily bookings trend (last 7 active journey or booking dates)
        Map<LocalDate, List<TicketBooking>> byDate = allBookings.stream()
                .collect(Collectors.groupingBy(b -> b.getJourneyDate()));

        List<DailyStatDTO> daily = byDate.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .limit(10)
                .map(entry -> {
                    long bCount = entry.getValue().size();
                    long seatCount = entry.getValue().stream()
                            .filter(b -> b.getStatus() == BookingStatus.CONFIRMED)
                            .mapToLong(TicketBooking::getNumberOfPassengers)
                            .sum();
                    return new DailyStatDTO(entry.getKey().toString(), bCount, seatCount);
                })
                .collect(Collectors.toList());
        stats.setDailyBookings(daily);

        return stats;
    }

    public List<CustomerSummaryDTO> getCustomerSummaries() {
        List<TicketBooking> all = bookingRepository.findAllByOrderByBookingDateDesc();
        Map<String, List<TicketBooking>> grouped = all.stream()
                .collect(Collectors.groupingBy(
                        b -> b.getMobileNumber().trim() + "|" + b.getEmail().trim().toLowerCase(),
                        LinkedHashMap::new,
                        Collectors.toList()));

        List<CustomerSummaryDTO> result = new ArrayList<>();
        for (List<TicketBooking> group : grouped.values()) {
            TicketBooking latest = group.get(0);
            CustomerSummaryDTO dto = new CustomerSummaryDTO();
            dto.setPrimaryName(latest.getPrimaryPassengerName());
            dto.setMobileNumber(latest.getMobileNumber());
            dto.setEmail(latest.getEmail());
            dto.setTotalBookings(group.size());
            dto.setConfirmedBookings(group.stream().filter(b -> b.getStatus() == BookingStatus.CONFIRMED).count());
            dto.setCancelledBookings(group.stream().filter(b -> b.getStatus() == BookingStatus.CANCELLED).count());
            dto.setTotalPassengers(group.stream().mapToLong(TicketBooking::getNumberOfPassengers).sum());
            dto.setTotalSpent(group.stream()
                    .filter(b -> b.getStatus() == BookingStatus.CONFIRMED)
                    .map(TicketBooking::getTotalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add));
            dto.setLastJourneyDate(group.stream()
                    .map(TicketBooking::getJourneyDate)
                    .max(LocalDate::compareTo)
                    .orElse(latest.getJourneyDate()));
            result.add(dto);
        }
        return result;
    }

    private List<String> validateAndNormalizeSeats(Bus bus, List<PassengerDTO> passengers) {
        if (passengers == null || passengers.isEmpty()) {
            throw new IllegalArgumentException("At least one passenger and seat is required");
        }
        Set<String> validSeats = seatLayoutHelper.getValidSeatNumbers(bus);
        Set<String> uniqueRequested = new LinkedHashSet<>();
        for (PassengerDTO pax : passengers) {
            if (pax.getFullName() == null || pax.getFullName().trim().isEmpty()) {
                throw new IllegalArgumentException("Passenger full name is required");
            }
            if (pax.getAge() == null || pax.getAge() < 1 || pax.getAge() > 120) {
                throw new IllegalArgumentException("Passenger age must be between 1 and 120");
            }
            if (pax.getGender() == null || pax.getGender().trim().isEmpty()) {
                throw new IllegalArgumentException("Passenger gender is required");
            }
            String seat = pax.getSeatNumber() != null ? pax.getSeatNumber().trim().toUpperCase() : "";
            if (!validSeats.contains(seat)) {
                throw new IllegalArgumentException("Invalid seat number '" + seat + "' for bus " + bus.getBusNumber());
            }
            if (!uniqueRequested.add(seat)) {
                throw new IllegalArgumentException("Duplicate seat selected: " + seat);
            }
            pax.setSeatNumber(seat);
        }
        return new ArrayList<>(uniqueRequested);
    }

    private void ensureSeatsAvailable(Long busId, LocalDate journeyDate, List<String> requestedSeats, Long excludeBookingId) {
        List<BookedSeat> existing = bookedSeatRepository.findByBusIdAndJourneyDate(busId, journeyDate);
        Set<String> alreadyBooked = existing.stream()
                .filter(bs -> excludeBookingId == null || !bs.getBooking().getId().equals(excludeBookingId))
                .map(bs -> bs.getSeatNumber().toUpperCase())
                .collect(Collectors.toSet());

        List<String> conflicts = requestedSeats.stream()
                .filter(alreadyBooked::contains)
                .collect(Collectors.toList());

        if (!conflicts.isEmpty()) {
            throw new SeatConflictException(
                    "Seat(s) " + String.join(", ", conflicts) + " are already booked for " + journeyDate);
        }
    }

    private List<BookingPassenger> buildPassengers(TicketBooking booking, List<PassengerDTO> passengerDTOs) {
        List<BookingPassenger> list = new ArrayList<>();
        for (PassengerDTO dto : passengerDTOs) {
            BookingPassenger pax = new BookingPassenger();
            pax.setBooking(booking);
            pax.setFullName(dto.getFullName().trim());
            pax.setAge(dto.getAge());
            pax.setGender(dto.getGender().trim());
            pax.setSeatNumber(dto.getSeatNumber().trim().toUpperCase());
            list.add(pax);
        }
        return list;
    }

    private void allocateSeats(Bus bus, TicketBooking booking, LocalDate journeyDate, List<String> seats) {
        for (String seatNo : seats) {
            BookedSeat bs = new BookedSeat();
            bs.setBus(bus);
            bs.setBooking(booking);
            bs.setJourneyDate(journeyDate);
            bs.setSeatNumber(seatNo);
            bookedSeatRepository.save(bs);
        }
    }

    private String generateUniqueBookingCode() {
        String datePart = LocalDate.now().format(DateTimeFormatter.ofPattern("yyMMdd"));
        for (int attempt = 0; attempt < 20; attempt++) {
            StringBuilder sb = new StringBuilder("RO").append(datePart);
            for (int i = 0; i < 4; i++) {
                sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            String candidate = sb.toString();
            if (!bookingRepository.existsByBookingCode(candidate)) {
                return candidate;
            }
        }
        return "RO" + System.currentTimeMillis();
    }

    public TicketBookingResponseDTO toResponseDTO(TicketBooking b) {
        TicketBookingResponseDTO dto = new TicketBookingResponseDTO();
        dto.setId(b.getId());
        dto.setBookingCode(b.getBookingCode());
        dto.setStatus(b.getStatus());
        dto.setBusId(b.getBus().getId());
        dto.setOperatorName(b.getBus().getOperatorName());
        dto.setBusNumber(b.getBus().getBusNumber());
        dto.setBusType(b.getBus().getBusType());
        dto.setBoardingPoint(b.getBus().getBoardingPoint());
        dto.setDroppingPoint(b.getBus().getDroppingPoint());
        dto.setDepartureTime(b.getBus().getDepartureTime());
        dto.setArrivalTime(b.getBus().getArrivalTime());
        dto.setDuration(b.getBus().getDuration());
        dto.setSource(b.getSource());
        dto.setDestination(b.getDestination());
        dto.setJourneyDate(b.getJourneyDate());
        dto.setPrimaryPassengerName(b.getPrimaryPassengerName());
        dto.setMobileNumber(b.getMobileNumber());
        dto.setEmail(b.getEmail());
        dto.setSeatNumbers(b.getSeatNumbers());
        dto.setSeatList(Arrays.stream(b.getSeatNumbers().split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toList()));
        dto.setNumberOfPassengers(b.getNumberOfPassengers());
        dto.setPricePerSeat(b.getPricePerSeat());
        dto.setTotalAmount(b.getTotalAmount());
        dto.setBookingDate(b.getBookingDate());
        dto.setUpdatedAt(b.getUpdatedAt());

        List<PassengerDTO> paxList = b.getPassengers().stream().map(p -> {
            PassengerDTO pd = new PassengerDTO();
            pd.setId(p.getId());
            pd.setFullName(p.getFullName());
            pd.setAge(p.getAge());
            pd.setGender(p.getGender());
            pd.setSeatNumber(p.getSeatNumber());
            return pd;
        }).collect(Collectors.toList());
        dto.setPassengers(paxList);
        return dto;
    }
}
