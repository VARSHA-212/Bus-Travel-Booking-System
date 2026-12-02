# Customer My Bookings Feature

The customer-facing **My Bookings** section uses the existing `ticket_bookings` records and existing booking/passenger/seat entities. It does not introduce a duplicate booking table.

## Customer workflow

1. Open **My Bookings** from the customer navigation.
2. Search using the booking PNR, registered mobile number, or registered email address.
3. Use **View Ticket** to inspect the full ticket and passenger/seat details, or **Download PDF** for the ticket PDF.
4. Use **Edit Details** on a confirmed booking to open the customer edit form. Enter the original registered mobile number or email for ownership verification, then update contact details, journey date, passenger names, ages, genders, and seat numbers.
5. The existing booking service validates the requested seats against current reservations and updates the existing MySQL booking, passenger, and seat records in a transaction.
6. Use **Cancel Booking** to retain a cancelled booking record while releasing its seats, or **Delete** to permanently remove the booking after registered-contact verification and confirmation.

## API routes used

- `GET /api/v1/bookings/lookup?query=...` — find bookings by PNR, mobile number, or email.
- `PUT /api/v1/bookings/{bookingCode}` — update a customer booking; requires `X-Booking-Contact` with the registered mobile or email.
- `DELETE /api/v1/bookings/{bookingCode}` — permanently delete a customer booking; requires `X-Booking-Contact`.
- `POST /api/v1/bookings/{bookingCode}/cancel` — existing cancellation flow.

## Run locally

Run the existing Spring Boot application with Java 17 and Maven after configuring MySQL in `src/main/resources/application.properties`. The default application port in that file is **8081**. If that port is occupied, stop the process using it or set `server.port=8082` and open `http://localhost:8082`.

The browser-side JavaScript was syntax-checked. A Maven build could not be run in the packaging environment because Maven is not installed; run `mvn clean package` in the local project environment before deployment.
