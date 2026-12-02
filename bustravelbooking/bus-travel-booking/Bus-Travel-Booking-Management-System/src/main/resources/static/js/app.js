
const API_URL = "/api/v1/bus-bookings";

// Get HTML elements
const bookingForm = document.getElementById("bookingForm");
const bookingTableBody = document.getElementById("bookingTableBody");
const formMessage = document.getElementById("formMessage");
const reportMessage = document.getElementById("reportMessage");

// Set minimum travel date to today
document.getElementById("travelDate").min =
    new Date().toLocaleDateString("en-CA");

document.getElementById("reportDate").min =
    new Date().toLocaleDateString("en-CA");


// Display messages
function showMessage(element, message, type) {
    element.textContent = message;
    element.className = "mt-3 alert alert-" + type;
}


// Handle booking form submission
bookingForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const bookingID = document.getElementById("bookingID").value;

    const bookingData = {
        passengerName: document.getElementById("passengerName").value.trim(),
        busNumber: document.getElementById("busNumber").value.trim(),
        source: document.getElementById("source").value.trim(),
        destination: document.getElementById("destination").value.trim(),
        travelDate: document.getElementById("travelDate").value,
        seatNumber: Number(document.getElementById("seatNumber").value),
        ticketFare: Number(document.getElementById("ticketFare").value)
    };

    try {

        let response;

        if (bookingID) {

            // Update existing booking
            response = await fetch(`${API_URL}/${bookingID}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(bookingData)
            });

        } else {

            // Add new booking
            response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(bookingData)
            });

        }

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || "Booking operation failed");
        }

        const result = await response.json();

        if (bookingID) {
            showMessage(formMessage, "Booking updated successfully!", "success");
        } else {
            showMessage(formMessage, "Booking created successfully! Booking ID: " + result.bookingID, "success");
        }

        bookingForm.reset();
        document.getElementById("bookingID").value = "";

        document.querySelector("#bookingForm button[type='submit']").textContent =
            "Save Booking";

        loadBookings();

    } catch (error) {

        showMessage(formMessage, error.message, "danger");

    }

});


// Load all bookings
async function loadBookings() {

    try {

        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Unable to load bookings");
        }

        const bookings = await response.json();

        displayBookings(bookings);

    } catch (error) {

        bookingTableBody.replaceChildren();

        showMessage(formMessage, error.message, "danger");

    }

}


// Display bookings in table
function displayBookings(bookings) {

    // Dashboard figures are calculated from the live API response.
    const totalFare = bookings.reduce((sum, booking) => sum + (Number(booking.ticketFare) || 0), 0);
    const uniqueRoutes = new Set(bookings.map(booking =>
        `${(booking.source || "").trim().toLowerCase()}|${(booking.destination || "").trim().toLowerCase()}`
    ).filter(route => route !== "|"));
    const uniquePassengers = new Set(bookings.map(booking =>
        (booking.passengerName || "").trim().toLowerCase()
    ).filter(Boolean));

    const bookingStat = document.getElementById("statBookings");
    const fareStat = document.getElementById("statFare");
    const routeStat = document.getElementById("statRoutes");
    const passengerStat = document.getElementById("statPassengers");
    if (bookingStat) bookingStat.textContent = bookings.length.toLocaleString("en-IN");
    if (fareStat) fareStat.textContent = totalFare.toLocaleString("en-IN", {
        style: "currency", currency: "INR", maximumFractionDigits: 0
    });
    if (routeStat) routeStat.textContent = uniqueRoutes.size.toLocaleString("en-IN");
    if (passengerStat) passengerStat.textContent = uniquePassengers.size.toLocaleString("en-IN");

    bookingTableBody.replaceChildren();

    if (bookings.length === 0) {

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 9;
        cell.textContent = "No bookings found.";
        cell.className = "text-center";

        row.appendChild(cell);
        bookingTableBody.appendChild(row);

        return;
    }

    bookings.forEach(booking => {

        const row = document.createElement("tr");

        const values = [
            booking.bookingID,
            booking.passengerName,
            booking.busNumber,
            booking.source,
            booking.destination,
            booking.travelDate,
            booking.seatNumber,
            booking.ticketFare
        ];

        values.forEach(value => {

            const cell = document.createElement("td");
            cell.textContent = value ?? "";
            row.appendChild(cell);

        });

        // Actions cell
        const actionCell = document.createElement("td");

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.className = "btn btn-warning btn-sm me-2";

        editButton.addEventListener("click", () => {
            editBooking(booking);
        });

        const cancelButton = document.createElement("button");
        cancelButton.textContent = "Cancel";
        cancelButton.className = "btn btn-danger btn-sm";

        cancelButton.addEventListener("click", () => {
            cancelBooking(booking.bookingID);
        });

        actionCell.appendChild(editButton);
        actionCell.appendChild(cancelButton);

        row.appendChild(actionCell);

        bookingTableBody.appendChild(row);

    });

}


// Edit booking
function editBooking(booking) {

    document.getElementById("bookingID").value = booking.bookingID;
    document.getElementById("passengerName").value = booking.passengerName;
    document.getElementById("busNumber").value = booking.busNumber;
    document.getElementById("source").value = booking.source;
    document.getElementById("destination").value = booking.destination;
    document.getElementById("travelDate").value = booking.travelDate;
    document.getElementById("seatNumber").value = booking.seatNumber;
    document.getElementById("ticketFare").value = booking.ticketFare;

    document.querySelector("#bookingForm button[type='submit']").textContent =
        "Update Booking";

    document.getElementById("formMessage").textContent = "";

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


// Cancel booking
async function cancelBooking(id) {

    const confirmCancel = confirm(
        "Are you sure you want to cancel this booking?"
    );

    if (!confirmCancel) {
        return;
    }

    try {

        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE"
        });

        if (!response.ok) {
            throw new Error("Unable to cancel booking");
        }

        showMessage(formMessage, "Booking cancelled successfully!", "success");

        // DELETE returns HTTP 204 with no response body.
        // Therefore, we do not call response.json() here.
        loadBookings();

    } catch (error) {

        showMessage(formMessage, error.message, "danger");

    }

}


// Search bookings by route
async function searchByRoute() {

    const source = document.getElementById("reportSource").value.trim();
    const destination = document.getElementById("reportDestination").value.trim();

    if (!source || !destination) {
        showMessage(reportMessage, "Please enter both source and destination.", "warning");
        return;
    }

    const params = new URLSearchParams({
        source: source,
        dest: destination
    });

    searchBookings(`${API_URL}/reports/route?${params}`);

}


// Search bookings by date
async function searchByDate() {

    const travelDate = document.getElementById("reportDate").value;

    if (!travelDate) {
        showMessage(reportMessage, "Please select a travel date.", "warning");
        return;
    }

    const params = new URLSearchParams({
        travelDate: travelDate
    });

    searchBookings(`${API_URL}/reports/date?${params}`);

}


// Search bookings by passenger
async function searchByPassenger() {

    const passengerName = document.getElementById("reportPassenger").value.trim();

    if (!passengerName) {
        showMessage(reportMessage, "Please enter a passenger name.", "warning");
        return;
    }

    const params = new URLSearchParams({
        passengerName: passengerName
    });

    searchBookings(`${API_URL}/reports/passenger?${params}`);

}


// Common function for report searches
async function searchBookings(url) {

    try {

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Unable to retrieve report");
        }

        const bookings = await response.json();

        displayBookings(bookings);

        showMessage(
            reportMessage,
            bookings.length + " booking(s) found.",
            "success"
        );

    } catch (error) {

        showMessage(reportMessage, error.message, "danger");

    }

}


// Load bookings when page opens
document.addEventListener("DOMContentLoaded", loadBookings);
