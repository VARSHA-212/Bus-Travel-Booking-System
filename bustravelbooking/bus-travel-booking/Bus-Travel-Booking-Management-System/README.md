# RouteOne — Online Bus Ticket Booking & Fleet Management System

An upgraded, full-stack Online Bus Ticket Booking Management System built on the existing **Spring Boot 3.3.5**, **MySQL**, **HTML5/CSS3**, **Bootstrap 5**, **Chart.js**, and **Vanilla JavaScript** architecture.

## Key Features

### Customer Experience
- **Modern Search & Hero Interface:** Search available buses by source, destination, and journey date with city autocomplete, swap cities, and quick date chips.
- **Bus Search & Filters:** Filter results by bus type (`AC`, `Non-AC`, `Sleeper`, `Seater`) and sort by departure time, fare, or available seats. Displays operator, bus number, timings, duration, boarding/dropping points, live available seats, and fare.
- **Interactive Seat Selection:** Realistic 2+2 Seater and dual-deck 2+1 Sleeper layouts with Driver Position indicator, color-coded seats (Green = Available, Red = Booked, Blue = Selected), multi-seat selection, and live fare calculation.
- **Customer Details & Direct Confirmation (No Payment):** Auto-transfers selected bus, route, date, and seats; collects contact details plus individual passenger info (name, age, gender) per seat; confirms booking atomically in MySQL without any payment gateway.
- **Official Bus Ticket & Real PDF Download:** Generates a printable boarding-pass style ticket with unique PNR/Booking ID and downloads a genuine `.pdf` ticket (`GET /api/v1/bookings/{bookingCode}/ticket.pdf`).
- **My Bookings & Contact Us:** Customers can retrieve their booking history by PNR, registered mobile number, or email; view complete ticket/passenger/seat/fare details; download PDFs; and cancel or permanently delete their own bookings. Edit requires matching the booking's registered mobile number or email and supports journey date, contact details, passenger names, ages, genders, and seat numbers. Seat conflicts are validated before changes are committed; deletion/cancellation releases reserved seats.

### Admin Portal (`admin` / `admin123`)
- **Operations Dashboard:** Live database KPIs (Total Bookings, Confirmed, Cancelled, Total Passengers, Available Buses, Active Seats Booked) and interactive Chart.js visualizations.
- **Complete Booking Records & 8-Criteria Search:** Search and filter simultaneously by Passenger Name, Mobile Number, Booking ID/PNR, Source, Destination, Journey Date, Booking Date, and Status.
- **Edit Booking:** Modify passenger details, contact info, bus/route, journey date, and seats using an interactive seat picker with live conflict checks, automatic seat release/allocation, and fare recalculation.
- **Cancel & Permanent Delete:** Cancel bookings (status → `CANCELLED`, seats released immediately) or permanently delete records with confirmation dialogs and registered-contact verification.
- **Manage Buses, Customers & Reports:** Full fleet CRUD, aggregated customer directory, route analytics, CSV export, and customer inquiry viewer.

## Preserved Legacy Endpoints
All original endpoints under `/api/v1/bus-bookings` remain intact and functional.

## New REST API Endpoints
- **Public Buses:** `GET /api/v1/buses/search`, `GET /api/v1/buses/cities`, `GET /api/v1/buses/popular`, `GET /api/v1/buses/{busId}/seats`
- **Public Bookings & PDF:** `POST /api/v1/bookings`, `GET /api/v1/bookings/lookup`, `GET /api/v1/bookings/{bookingCode}`, `PUT /api/v1/bookings/{bookingCode}` (requires `X-Booking-Contact`), `DELETE /api/v1/bookings/{bookingCode}` (requires `X-Booking-Contact`), `POST /api/v1/bookings/{bookingCode}/cancel`, `GET /api/v1/bookings/{bookingCode}/ticket.pdf`
- **Contact:** `POST /api/v1/contact`
- **Admin Auth:** `POST /api/v1/admin/auth/login`, `POST /api/v1/admin/auth/logout`, `GET /api/v1/admin/auth/me`
- **Admin Management:** `/api/v1/admin/dashboard`, `/api/v1/admin/bookings/**`, `/api/v1/admin/buses/**`, `/api/v1/admin/customers`, `/api/v1/admin/messages`

## Running the Project
1. Ensure MySQL is running with database `bus_booking_db` and credentials configured in `src/main/resources/application.properties` (`root` / `password`, port `8081`).
2. Run from STS / Eclipse / VS Code by launching `com.example.bustravelbooking.BusTravelBookingApplication`, or via Maven:
   ```bash
   mvn spring-boot:run
   ```
3. Open `http://localhost:8081` in your browser.
4. Default Admin Login: **Username:** `admin` | **Password:** `admin123`


## Reports page enhancement
The Admin Dashboard's Reports tab now includes database-backed summary cards and an all-bookings table. Administrators can search by PNR, customer name, mobile number, bus number, operator, source, or destination, and use View, Edit, Cancel, and Delete actions. Editing uses the existing seat-map validation workflow; cancellation uses the existing transactional cancellation service so reserved seats are released.

The existing customer My Bookings flow is retained. It uses the project's existing PNR/mobile/email lookup and booking-contact verification for customer edit/delete operations. This project does not currently define a separate customer-account login/session model, so My Bookings is not an authenticated-account-only listing.
