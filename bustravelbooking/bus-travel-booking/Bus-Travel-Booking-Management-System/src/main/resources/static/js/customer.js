// Customer Experience Controller for RouteOne
const CustomerModule = (() => {
  const {
    request, esc, formatINR, formatTime, formatDate, formatDateTime,
    todayIso, showToast, openConfirm, renderSeatChassis
  } = RouteOneApi;

  const state = {
    source: "",
    destination: "",
    journeyDate: todayIso(0),
    buses: [],
    activeBusTypeFilter: "ALL",
    sortBy: "departure",
    openSeatBusId: null,
    seatMapData: null,
    selectedSeats: new Set(),
    activeBus: null,
    currentTicket: null,
    editingCustomerBooking: null
  };

  function init() {
    const today = todayIso(0);
    const homeDate = document.getElementById("homeJourneyDate");
    const searchDate = document.getElementById("searchJourneyDate");
    homeDate.min = today;
    homeDate.value = today;
    searchDate.min = today;
    searchDate.value = today;

    // Quick date chips
    document.querySelectorAll(".date-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".date-chip").forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        const offset = Number(chip.dataset.dateOffset || 0);
        homeDate.value = todayIso(offset);
      });
    });

    // Swap buttons
    document.getElementById("homeSwapBtn").addEventListener("click", () => {
      const s = document.getElementById("homeSource");
      const d = document.getElementById("homeDestination");
      [s.value, d.value] = [d.value, s.value];
    });
    document.getElementById("searchSwapBtn").addEventListener("click", () => {
      const s = document.getElementById("searchSource");
      const d = document.getElementById("searchDestination");
      [s.value, d.value] = [d.value, s.value];
    });

    // Search Forms
    document.getElementById("homeSearchForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      await runBusSearch(
        document.getElementById("homeSource").value.trim(),
        document.getElementById("homeDestination").value.trim(),
        document.getElementById("homeJourneyDate").value
      );
    });

    document.getElementById("resultsSearchForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      await runBusSearch(
        document.getElementById("searchSource").value.trim(),
        document.getElementById("searchDestination").value.trim(),
        document.getElementById("searchJourneyDate").value
      );
    });

    // Bus Result Filters & Sort
    document.querySelectorAll("#busTypeFilterChips .filter-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        document.querySelectorAll("#busTypeFilterChips .filter-chip").forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        state.activeBusTypeFilter = chip.dataset.type;
        renderBusResults();
      });
    });

    document.getElementById("busSortSelect").addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderBusResults();
    });

    document.getElementById("resetBusFilters").addEventListener("click", () => {
      state.activeBusTypeFilter = "ALL";
      state.sortBy = "departure";
      document.getElementById("busSortSelect").value = "departure";
      document.querySelectorAll("#busTypeFilterChips .filter-chip").forEach(c => {
        c.classList.toggle("active", c.dataset.type === "ALL");
      });
      renderBusResults();
    });

    // Checkout Navigation & Submit
    document.getElementById("backToSeatsBtn").addEventListener("click", () => {
      AppRouter.navigate("search");
    });

    document.getElementById("checkoutForm").addEventListener("submit", handleConfirmBooking);

    // Ticket Action Buttons
    document.getElementById("btnDownloadPdf").addEventListener("click", () => {
      if (state.currentTicket) {
        downloadTicketPdf(state.currentTicket.bookingCode);
      }
    });
    document.getElementById("btnPrintTicket").addEventListener("click", () => {
      window.print();
    });
    document.getElementById("btnViewMyBooking").addEventListener("click", () => {
      if (state.currentTicket) {
        document.getElementById("myBookingQuery").value = state.currentTicket.bookingCode;
        AppRouter.navigate("my-bookings");
        lookupMyBookings(state.currentTicket.bookingCode);
      } else {
        AppRouter.navigate("my-bookings");
      }
    });
    document.getElementById("btnBackHome").addEventListener("click", () => {
      AppRouter.navigate("home");
    });

    // My Bookings lookup
    document.getElementById("myBookingsSearchForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const q = document.getElementById("myBookingQuery").value.trim();
      lookupMyBookings(q);
    });

    document.getElementById("customerEditBookingForm").addEventListener("submit", saveCustomerBookingEdits);

    // Contact Us form
    document.getElementById("contactForm").addEventListener("submit", handleContactSubmit);

    loadCitiesAndPopularRoutes();
  }

  async function loadCitiesAndPopularRoutes() {
    try {
      const [cities, buses] = await Promise.all([
        request("/api/v1/buses/cities"),
        request("/api/v1/buses/popular")
      ]);

      const srcList = document.getElementById("sourceCitiesList");
      const dstList = document.getElementById("destCitiesList");
      srcList.innerHTML = (cities.sources || []).map(c => `<option value="${esc(c)}">`).join("");
      dstList.innerHTML = (cities.destinations || []).map(c => `<option value="${esc(c)}">`).join("");

      renderPopularRoutes(buses || []);
    } catch (err) {
      console.error("Failed to load routes:", err);
    }
  }

  function renderPopularRoutes(buses) {
    const grid = document.getElementById("popularRoutesGrid");
    if (!grid) return;

    // Group active buses into unique source -> destination routes
    const routeMap = new Map();
    buses.forEach(bus => {
      const key = `${bus.source.toLowerCase()}|${bus.destination.toLowerCase()}`;
      if (!routeMap.has(key)) {
        routeMap.set(key, {
          source: bus.source,
          destination: bus.destination,
          minFare: Number(bus.fare),
          busCount: 1
        });
      } else {
        const entry = routeMap.get(key);
        entry.busCount += 1;
        entry.minFare = Math.min(entry.minFare, Number(bus.fare));
      }
    });

    const routes = Array.from(routeMap.values()).slice(0, 8);
    if (routes.length === 0) {
      grid.innerHTML = `<div class="empty-box"><p class="text-muted mb-0">No active routes configured yet.</p></div>`;
      return;
    }

    grid.innerHTML = routes.map(r => `
      <div class="route-card" data-src="${esc(r.source)}" data-dst="${esc(r.destination)}">
        <div class="route-card-top">
          <div class="route-cities">${esc(r.source)} <i class="bi bi-arrow-right text-danger mx-1"></i> ${esc(r.destination)}</div>
          <span class="route-price-tag">From ${formatINR(r.minFare)}</span>
        </div>
        <div class="d-flex justify-content-between align-items-center small text-muted">
          <span><i class="bi bi-bus-front me-1"></i> ${r.busCount} Bus${r.busCount > 1 ? "es" : ""} Daily</span>
          <span class="text-primary fw-semibold">View Seats <i class="bi bi-chevron-right"></i></span>
        </div>
      </div>
    `).join("");

    grid.querySelectorAll(".route-card").forEach(card => {
      card.addEventListener("click", () => {
        const src = card.dataset.src;
        const dst = card.dataset.dst;
        const date = document.getElementById("homeJourneyDate").value || todayIso(0);
        document.getElementById("homeSource").value = src;
        document.getElementById("homeDestination").value = dst;
        runBusSearch(src, dst, date);
      });
    });
  }

  async function runBusSearch(source, destination, journeyDate) {
    if (!source || !destination || !journeyDate) {
      showToast("Please enter source, destination, and journey date.", "warning");
      return;
    }
    if (source.toLowerCase() === destination.toLowerCase()) {
      showToast("Source and destination locations must be different.", "warning");
      return;
    }

    state.source = source;
    state.destination = destination;
    state.journeyDate = journeyDate;
    state.openSeatBusId = null;
    state.selectedSeats.clear();

    document.getElementById("searchSource").value = source;
    document.getElementById("searchDestination").value = destination;
    document.getElementById("searchJourneyDate").value = journeyDate;

    AppRouter.navigate("search");

    const container = document.getElementById("busResultsContainer");
    container.innerHTML = `<div class="surface-card text-center py-5"><div class="spinner-border text-danger mb-2"></div><p class="text-muted mb-0">Searching live buses from ${esc(source)} to ${esc(destination)}...</p></div>`;

    try {
      const params = new URLSearchParams({ source, destination, journeyDate });
      const buses = await request(`/api/v1/buses/search?${params}`);
      state.buses = buses || [];
      renderBusResults();
    } catch (err) {
      state.buses = [];
      container.innerHTML = `<div class="empty-box"><i class="bi bi-exclamation-triangle fs-1 text-danger mb-2 d-block"></i><h5>Search Failed</h5><p class="text-muted mb-0">${esc(err.message)}</p></div>`;
    }
  }

  function renderBusResults() {
    const container = document.getElementById("busResultsContainer");
    const titleEl = document.getElementById("resultsTitle");
    const subEl = document.getElementById("resultsSubtitle");
    const countBadge = document.getElementById("resultsCountBadge");

    if (!state.source || !state.destination) {
      titleEl.textContent = "Search Available Buses";
      subEl.textContent = "Enter source, destination, and journey date above to view available buses.";
      countBadge.textContent = "0 Buses";
      container.innerHTML = `
        <div class="empty-box">
          <i class="bi bi-bus-front fs-1 text-primary mb-3 d-block"></i>
          <h5 class="fw-bold">Plan Your Bus Journey</h5>
          <p class="text-muted mb-0">Enter your source city, destination city, and journey date in the search bar above.</p>
        </div>
      `;
      return;
    }

    titleEl.textContent = `${state.source} → ${state.destination}`;
    subEl.textContent = `Journey Date: ${formatDate(state.journeyDate)}`;

    let filtered = [...state.buses];
    if (state.activeBusTypeFilter !== "ALL") {
      filtered = filtered.filter(b => {
        const t = (b.busType || "").toUpperCase();
        if (state.activeBusTypeFilter === "NON-AC") return t.includes("NON-AC");
        if (state.activeBusTypeFilter === "AC") return t.includes("AC") && !t.includes("NON-AC");
        return t.includes(state.activeBusTypeFilter);
      });
    }

    filtered.sort((a, b) => {
      if (state.sortBy === "priceAsc") return Number(a.fare) - Number(b.fare);
      if (state.sortBy === "priceDesc") return Number(b.fare) - Number(a.fare);
      if (state.sortBy === "seatsDesc") return (b.availableSeats || 0) - (a.availableSeats || 0);
      return String(a.departureTime).localeCompare(String(b.departureTime));
    });

    countBadge.textContent = `${filtered.length} Bus${filtered.length === 1 ? "" : "es"} Found`;

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-box">
          <i class="bi bi-signpost-split fs-1 text-danger mb-3 d-block"></i>
          <h4 class="fw-bold">No Buses Available</h4>
          <p class="text-muted mb-3">We couldn't find any buses from <strong>${esc(state.source)}</strong> to <strong>${esc(state.destination)}</strong> matching your current filters on <strong>${formatDate(state.journeyDate)}</strong>.</p>
          <button type="button" class="btn btn-outline-primary px-4" onclick="AppRouter.navigate('home')">
            <i class="bi bi-arrow-left me-1"></i>Try Another Route or Date
          </button>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(bus => {
      const avail = bus.availableSeats ?? bus.totalSeats;
      const availClass = avail === 0 ? "soldout" : (avail <= 8 ? "low" : "high");
      const isSeatOpen = state.openSeatBusId === bus.id;

      return `
        <article class="bus-card" id="bus-card-${bus.id}">
          <div class="bus-card-main">
            <div>
              <div class="bus-operator">${esc(bus.operatorName)}</div>
              <div class="bus-meta-badges">
                <span class="badge-bus-type">${esc(bus.busType)}</span>
                <span class="badge-bus-num"><i class="bi bi-hash"></i>${esc(bus.busNumber)}</span>
              </div>
              <div class="bus-amenities"><i class="bi bi-stars text-warning me-1"></i>${esc(bus.amenities || "GPS, Charging Point")}</div>
            </div>

            <div class="bus-timeline">
              <div>
                <div class="time-big">${formatTime(bus.departureTime)}</div>
                <div class="fw-semibold small">${esc(bus.source)}</div>
                <div class="point-sub"><i class="bi bi-geo-alt"></i> ${esc(bus.boardingPoint)}</div>
              </div>
              <div class="duration-line">
                <span>${esc(bus.duration)}</span>
              </div>
              <div class="text-end">
                <div class="time-big">${formatTime(bus.arrivalTime)}</div>
                <div class="fw-semibold small">${esc(bus.destination)}</div>
                <div class="point-sub"><i class="bi bi-pin-map"></i> ${esc(bus.droppingPoint)}</div>
              </div>
            </div>

            <div class="bus-price-col">
              <div class="small text-muted">Ticket Price</div>
              <div class="price-big">${formatINR(bus.fare)}</div>
              <div>
                <span class="seats-avail-pill ${availClass}">
                  ${avail > 0 ? `${avail} Seats Available` : "Sold Out"}
                </span>
              </div>
              <button type="button" class="btn-view-seats" data-bus-id="${bus.id}" ${avail === 0 ? "disabled" : ""}>
                ${isSeatOpen ? "Hide Seats" : "View Seats"}
              </button>
            </div>
          </div>
          <div id="seat-drawer-${bus.id}" class="seat-drawer ${isSeatOpen ? "" : "d-none"}"></div>
        </article>
      `;
    }).join("");

    container.querySelectorAll(".btn-view-seats").forEach(btn => {
      btn.addEventListener("click", () => {
        const busId = Number(btn.dataset.busId);
        toggleSeatDrawer(busId);
      });
    });

    if (state.openSeatBusId && state.seatMapData) {
      const drawer = document.getElementById(`seat-drawer-${state.openSeatBusId}`);
      if (drawer) {
        renderSeatDrawerContent(drawer, state.seatMapData);
      }
    }
  }

  async function toggleSeatDrawer(busId) {
    if (state.openSeatBusId === busId) {
      state.openSeatBusId = null;
      state.seatMapData = null;
      state.selectedSeats.clear();
      renderBusResults();
      return;
    }

    state.openSeatBusId = busId;
    state.selectedSeats.clear();
    state.activeBus = state.buses.find(b => b.id === busId) || null;
    renderBusResults();

    const drawer = document.getElementById(`seat-drawer-${busId}`);
    if (!drawer) return;
    drawer.classList.remove("d-none");
    drawer.innerHTML = `<div class="text-center py-4"><div class="spinner-border text-primary spinner-border-sm me-2"></div>Loading live seat availability...</div>`;

    try {
      const data = await request(`/api/v1/buses/${busId}/seats?journeyDate=${encodeURIComponent(state.journeyDate)}`);
      state.seatMapData = data;
      state.activeBus = data.bus;
      renderSeatDrawerContent(drawer, data);
    } catch (err) {
      drawer.innerHTML = `<div class="alert alert-danger mb-0">${esc(err.message)}</div>`;
    }
  }

  function renderSeatDrawerContent(drawer, seatMap) {
    const bus = seatMap.bus;
    const fare = Number(bus.fare) || 0;
    const selectedList = Array.from(state.selectedSeats);
    const totalAmount = fare * selectedList.length;

    drawer.innerHTML = `
      <div class="seat-drawer-grid">
        <div>
          <div class="d-flex flex-wrap justify-content-between align-items-center mb-2 gap-2">
            <h6 class="fw-bold mb-0">Select Your Seats — ${esc(bus.operatorName)} (${esc(bus.busType)})</h6>
            <div class="d-flex gap-3 small">
              <span><span class="seat-dot available me-1" style="width:12px;height:12px;"></span>Available</span>
              <span><span class="seat-dot booked me-1" style="width:12px;height:12px;"></span>Booked</span>
              <span><span class="seat-dot selected me-1" style="width:12px;height:12px;"></span>Selected</span>
            </div>
          </div>
          <div id="chassis-${bus.id}"></div>
        </div>

        <div class="seat-summary-box">
          <h6 class="fw-bold text-uppercase small text-muted mb-3">Live Booking Summary</h6>
          <div class="summary-kv"><span>Route</span><strong>${esc(bus.source)} → ${esc(bus.destination)}</strong></div>
          <div class="summary-kv"><span>Date</span><strong>${formatDate(seatMap.journeyDate)}</strong></div>
          <div class="summary-kv"><span>Boarding</span><strong>${esc(bus.boardingPoint)}</strong></div>
          <div class="summary-kv"><span>Dropping</span><strong>${esc(bus.droppingPoint)}</strong></div>
          <hr>
          <div class="mb-2">
            <div class="small text-muted mb-1">Selected Seat Numbers</div>
            <div class="selected-seat-tags" id="selectedSeatsTags-${bus.id}">
              ${selectedList.length ? selectedList.map(s => `<span class="seat-pill">${esc(s)}</span>`).join("") : `<span class="text-muted small">No seats selected yet</span>`}
            </div>
          </div>
          <div class="summary-kv mt-3"><span>Seats Selected</span><strong id="seatCount-${bus.id}">${selectedList.length}</strong></div>
          <div class="summary-kv"><span>Price Per Seat</span><strong>${formatINR(fare)}</strong></div>
          <hr>
          <div class="d-flex justify-content-between align-items-center mb-3">
            <span class="fw-bold">Total Amount</span>
            <span class="fs-4 fw-extrabold text-success" id="seatTotal-${bus.id}">${formatINR(totalAmount)}</span>
          </div>
          <button type="button" class="btn btn-primary w-100 btn-lg fw-bold" id="continueBookingBtn-${bus.id}" ${selectedList.length === 0 ? "disabled" : ""}>
            Continue to Booking <i class="bi bi-arrow-right ms-1"></i>
          </button>
        </div>
      </div>
    `;

    const chassisEl = document.getElementById(`chassis-${bus.id}`);
    renderSeatChassis(chassisEl, seatMap, state.selectedSeats, (seatNo) => {
      if (state.selectedSeats.has(seatNo)) {
        state.selectedSeats.delete(seatNo);
      } else {
        state.selectedSeats.add(seatNo);
      }
      renderSeatDrawerContent(drawer, seatMap);
    });

    document.getElementById(`continueBookingBtn-${bus.id}`).addEventListener("click", () => {
      if (state.selectedSeats.size === 0) {
        showToast("Please select at least one available seat.", "warning");
        return;
      }
      openCheckoutView();
    });
  }

  function openCheckoutView() {
    const bus = state.activeBus;
    const seats = Array.from(state.selectedSeats);
    if (!bus || seats.length === 0) {
      AppRouter.navigate("search");
      return;
    }

    const fare = Number(bus.fare) || 0;
    const total = fare * seats.length;

    // Auto-transfer all previously selected details (read-only summary)
    document.getElementById("sumBusName").textContent = bus.operatorName;
    document.getElementById("sumBusMeta").textContent = `${bus.busType} • ${bus.busNumber}`;
    document.getElementById("sumSource").textContent = bus.source;
    document.getElementById("sumDest").textContent = bus.destination;
    document.getElementById("sumDepTime").textContent = formatTime(bus.departureTime);
    document.getElementById("sumArrTime").textContent = formatTime(bus.arrivalTime);
    document.getElementById("sumDuration").textContent = bus.duration;
    document.getElementById("sumBoarding").textContent = bus.boardingPoint;
    document.getElementById("sumDropping").textContent = bus.droppingPoint;
    document.getElementById("sumJourneyDate").textContent = formatDate(state.journeyDate);
    document.getElementById("sumSeats").textContent = seats.join(", ");
    document.getElementById("sumPassengerCount").textContent = String(seats.length);
    document.getElementById("sumPricePerSeat").textContent = formatINR(fare);
    document.getElementById("sumTotalAmount").textContent = formatINR(total);

    // Render separate passenger inputs for each selected seat
    const paxContainer = document.getElementById("passengerFormsContainer");
    paxContainer.innerHTML = seats.map((seatNo, idx) => `
      <div class="passenger-card-item" data-seat="${esc(seatNo)}">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <span class="fw-bold text-navy">Passenger ${idx + 1} ${idx === 0 ? "(Primary Traveller)" : ""}</span>
          <span class="seat-pill">Seat ${esc(seatNo)}</span>
        </div>
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label small fw-semibold">Full Name *</label>
            <input type="text" class="form-control pax-name" placeholder="Enter passenger full name" required>
          </div>
          <div class="col-md-3">
            <label class="form-label small fw-semibold">Age *</label>
            <input type="number" class="form-control pax-age" min="1" max="120" placeholder="Age" required>
          </div>
          <div class="col-md-3">
            <label class="form-label small fw-semibold">Gender *</label>
            <select class="form-select pax-gender" required>
              <option value="">Select</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>
      </div>
    `).join("");

    document.getElementById("checkoutErrorBox").classList.add("d-none");
    AppRouter.navigate("checkout");
  }

  async function handleConfirmBooking(e) {
    e.preventDefault();
    const errorBox = document.getElementById("checkoutErrorBox");
    errorBox.classList.add("d-none");

    const mobile = document.getElementById("contactMobile").value.trim();
    const email = document.getElementById("contactEmail").value.trim();

    if (!/^[0-9+\-\s]{10,15}$/.test(mobile)) {
      errorBox.textContent = "Please enter a valid 10-digit mobile number.";
      errorBox.classList.remove("d-none");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errorBox.textContent = "Please enter a valid email address.";
      errorBox.classList.remove("d-none");
      return;
    }

    const passengerCards = document.querySelectorAll("#passengerFormsContainer .passenger-card-item");
    const passengers = [];
    for (const card of passengerCards) {
      const seatNumber = card.dataset.seat;
      const fullName = card.querySelector(".pax-name").value.trim();
      const age = Number(card.querySelector(".pax-age").value);
      const gender = card.querySelector(".pax-gender").value;

      if (!fullName) {
        errorBox.textContent = `Please enter full name for passenger in Seat ${seatNumber}.`;
        errorBox.classList.remove("d-none");
        return;
      }
      if (!age || age < 1 || age > 120) {
        errorBox.textContent = `Please enter a valid age (1–120) for passenger in Seat ${seatNumber}.`;
        errorBox.classList.remove("d-none");
        return;
      }
      if (!gender) {
        errorBox.textContent = `Please select gender for passenger in Seat ${seatNumber}.`;
        errorBox.classList.remove("d-none");
        return;
      }
      passengers.push({ fullName, age, gender, seatNumber });
    }

    const btn = document.getElementById("confirmBookingBtn");
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Confirming Booking...`;

    try {
      const ticket = await request("/api/v1/bookings", {
        method: "POST",
        body: {
          busId: state.activeBus.id,
          journeyDate: state.journeyDate,
          mobileNumber: mobile,
          email,
          passengers
        }
      });

      state.currentTicket = ticket;
      state.selectedSeats.clear();
      state.openSeatBusId = null;
      document.getElementById("checkoutForm").reset();
      showTicketView(ticket, true);
      showToast(`Booking confirmed! PNR: ${ticket.bookingCode}`, "success");
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.remove("d-none");
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<i class="bi bi-ticket-perforated-fill me-2"></i>Confirm Booking`;
    }
  }

  function showTicketView(ticket, justConfirmed = false) {
    state.currentTicket = ticket;
    const isCancelled = ticket.status === "CANCELLED";

    const banner = document.getElementById("ticketSuccessBanner");
    banner.classList.toggle("d-none", !justConfirmed && !isCancelled);
    document.getElementById("ticketBannerTitle").textContent = isCancelled
      ? "Booking Cancelled"
      : "Booking Confirmed Successfully!";
    document.getElementById("ticketBannerSub").textContent = isCancelled
      ? "This reservation has been cancelled and its seats have been released."
      : `Your seats (${ticket.seatNumbers}) are permanently reserved. Download your official PDF ticket below.`;

    document.getElementById("tktBookingCode").textContent = ticket.bookingCode;
    document.getElementById("tktCodeFooter").textContent = ticket.bookingCode;
    const statusBadge = document.getElementById("tktStatusBadge");
    statusBadge.textContent = ticket.status;
    statusBadge.className = `status-pill ${isCancelled ? "cancelled" : ""}`;

    document.getElementById("tktSource").textContent = ticket.source;
    document.getElementById("tktDest").textContent = ticket.destination;
    document.getElementById("tktDepTime").textContent = formatTime(ticket.departureTime);
    document.getElementById("tktArrTime").textContent = formatTime(ticket.arrivalTime);
    document.getElementById("tktBoarding").textContent = ticket.boardingPoint;
    document.getElementById("tktDropping").textContent = ticket.droppingPoint;
    document.getElementById("tktDuration").textContent = ticket.duration;
    document.getElementById("tktJourneyDate").textContent = formatDate(ticket.journeyDate);
    document.getElementById("tktOperator").textContent = ticket.operatorName;
    document.getElementById("tktBusNumber").textContent = ticket.busNumber;
    document.getElementById("tktBusType").textContent = ticket.busType;
    document.getElementById("tktSeats").textContent = ticket.seatNumbers;
    document.getElementById("tktPaxCount").textContent = String(ticket.numberOfPassengers);
    document.getElementById("tktPaxCount2").textContent = String(ticket.numberOfPassengers);
    document.getElementById("tktMobile").textContent = ticket.mobileNumber;
    document.getElementById("tktEmail").textContent = ticket.email;
    document.getElementById("tktPricePerSeat").textContent = formatINR(ticket.pricePerSeat);
    document.getElementById("tktTotalAmount").textContent = formatINR(ticket.totalAmount);
    document.getElementById("tktBookingDate").textContent = formatDateTime(ticket.bookingDate);

    const paxBody = document.getElementById("tktPassengersBody");
    paxBody.innerHTML = (ticket.passengers || []).map((p, i) => `
      <tr>
        <td>${i + 1}</td>
        <td class="fw-semibold">${esc(p.fullName)}</td>
        <td>${esc(p.age)}</td>
        <td>${esc(p.gender)}</td>
        <td><span class="seat-pill">${esc(p.seatNumber)}</span></td>
      </tr>
    `).join("");

    AppRouter.navigate("ticket");
  }

  function downloadTicketPdf(bookingCode) {
    const url = `/api/v1/bookings/${encodeURIComponent(bookingCode)}/ticket.pdf`;
    const link = document.createElement("a");
    link.href = url;
    link.download = `Ticket-${bookingCode}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function lookupMyBookings(query) {
    const resultsEl = document.getElementById("myBookingsResults");
    if (!query) {
      resultsEl.innerHTML = "";
      return;
    }
    resultsEl.innerHTML = `<div class="col-12 text-center py-4"><div class="spinner-border text-danger"></div></div>`;

    try {
      const bookings = await request(`/api/v1/bookings/lookup?query=${encodeURIComponent(query)}`);
      if (!bookings || bookings.length === 0) {
        resultsEl.innerHTML = `
          <div class="col-12">
            <div class="empty-box">
              <i class="bi bi-search fs-1 text-muted mb-2 d-block"></i>
              <h5>No Bookings Found</h5>
              <p class="text-muted mb-0">No reservations matched <strong>${esc(query)}</strong>. Check your PNR, mobile number, or email.</p>
            </div>
          </div>
        `;
        return;
      }

      resultsEl.innerHTML = bookings.map(b => {
        const cancelled = b.status === "CANCELLED";
        return `
          <div class="col-lg-6">
            <div class="surface-card h-100 d-flex flex-column justify-content-between">
              <div>
                <div class="d-flex justify-content-between align-items-start mb-3">
                  <div>
                    <span class="small text-muted fw-bold">PNR / BOOKING ID</span>
                    <h5 class="fw-extrabold mb-0 text-navy">${esc(b.bookingCode)}</h5>
                  </div>
                  <span class="status-pill ${cancelled ? "cancelled" : ""}">${esc(b.status)}</span>
                </div>
                <div class="fw-bold fs-5 mb-1">${esc(b.source)} → ${esc(b.destination)}</div>
                <div class="small text-muted mb-3">${esc(b.operatorName)} (${esc(b.busNumber)}) • ${esc(b.busType)}</div>
                <div class="row g-2 small mb-3">
                  <div class="col-6"><span class="text-muted d-block">Journey Date</span><strong>${formatDate(b.journeyDate)}</strong></div>
                  <div class="col-6"><span class="text-muted d-block">Departure</span><strong>${formatTime(b.departureTime)}</strong></div>
                  <div class="col-6"><span class="text-muted d-block">Seats (${b.numberOfPassengers})</span><strong class="text-primary">${esc(b.seatNumbers)}</strong></div>
                  <div class="col-6"><span class="text-muted d-block">Total Fare</span><strong class="text-success">${formatINR(b.totalAmount)}</strong></div>
                </div>
              </div>
              <div class="d-flex flex-wrap gap-2 pt-3 border-top">
                <button type="button" class="btn btn-outline-primary btn-sm fw-semibold view-tkt-btn" data-code="${esc(b.bookingCode)}">
                  <i class="bi bi-ticket-detailed me-1"></i>View Ticket
                </button>
                <button type="button" class="btn btn-outline-danger btn-sm fw-semibold pdf-tkt-btn" data-code="${esc(b.bookingCode)}">
                  <i class="bi bi-file-earmark-pdf me-1"></i>Download PDF
                </button>
                ${!cancelled ? `
                  <button type="button" class="btn btn-outline-secondary btn-sm fw-semibold edit-tkt-btn" data-code="${esc(b.bookingCode)}">
                    <i class="bi bi-pencil-square me-1"></i>Edit Details
                  </button>
                  <button type="button" class="btn btn-light border text-danger btn-sm fw-semibold delete-tkt-btn" data-code="${esc(b.bookingCode)}" data-seats="${esc(b.seatNumbers)}">
                    <i class="bi bi-trash me-1"></i>Delete
                  </button>
                  <button type="button" class="btn btn-light border text-danger btn-sm fw-semibold ms-auto cancel-tkt-btn" data-code="${esc(b.bookingCode)}" data-contact="${esc(b.mobileNumber)}" data-seats="${esc(b.seatNumbers)}">
                    <i class="bi bi-x-circle me-1"></i>Cancel Booking
                  </button>
                ` : ""}
              </div>
            </div>
          </div>
        `;
      }).join("");

      resultsEl.querySelectorAll(".view-tkt-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const found = bookings.find(x => x.bookingCode === btn.dataset.code);
          if (found) showTicketView(found, false);
        });
      });

      resultsEl.querySelectorAll(".pdf-tkt-btn").forEach(btn => {
        btn.addEventListener("click", () => downloadTicketPdf(btn.dataset.code));
      });

      resultsEl.querySelectorAll(".edit-tkt-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const booking = bookings.find(x => x.bookingCode === btn.dataset.code);
          if (booking) openCustomerBookingEditor(booking);
        });
      });

      resultsEl.querySelectorAll(".delete-tkt-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const code = btn.dataset.code;
          openConfirm({
            title: `Delete Booking ${code}?`,
            body: `<p class="mb-0">This permanently deletes the booking record and releases its seats. This action cannot be undone.</p>`,
            confirmLabel: "Permanently Delete", confirmClass: "btn-danger",
            onConfirm: async () => {
              await request(`/api/v1/bookings/${encodeURIComponent(code)}`, {
                method: "DELETE"
              });
              showToast(`Booking ${code} deleted.`, "success");
              await lookupMyBookings(query);
            }
          });
        });
      });

      resultsEl.querySelectorAll(".cancel-tkt-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const code = btn.dataset.code;
          const contact = btn.dataset.contact;
          const seats = btn.dataset.seats;
          openConfirm({
            title: `Cancel Booking ${code}?`,
            body: `<p class="mb-0">Cancelling this booking will immediately release seats <strong>${esc(seats)}</strong> for other travellers. The record will remain visible as <strong>CANCELLED</strong>.</p>`,
            confirmLabel: "Yes, Cancel Booking",
            confirmClass: "btn-danger",
            onConfirm: async () => {
              await request(`/api/v1/bookings/${encodeURIComponent(code)}/cancel`, {
                method: "POST",
                body: { contact }
              });
              showToast(`Booking ${code} cancelled and seats released.`, "success");
              await lookupMyBookings(query);
            }
          });
        });
      });
    } catch (err) {
      resultsEl.innerHTML = `<div class="col-12"><div class="alert alert-danger">${esc(err.message)}</div></div>`;
    }
  }

  function openCustomerBookingEditor(booking) {
    if (!booking || booking.status !== "CONFIRMED") return;
    state.editingCustomerBooking = booking;
    document.getElementById("customerEditPnr").textContent = booking.bookingCode;
    document.getElementById("customerEditMobile").value = booking.mobileNumber || "";
    document.getElementById("customerEditEmail").value = booking.email || "";
    document.getElementById("customerEditDate").value = booking.journeyDate || "";
    document.getElementById("customerEditDate").min = todayIso(0);
    document.getElementById("customerEditFare").textContent = `Fare per seat: ${formatINR(booking.pricePerSeat || 0)}`;
    document.getElementById("customerEditError").classList.add("d-none");
    document.getElementById("customerEditPassengers").innerHTML = (booking.passengers || []).map((p, i) => `
      <div class="border rounded-3 p-3 bg-light customer-edit-passenger" data-index="${i}">
        <div class="fw-semibold mb-2">Passenger ${i + 1}</div>
        <div class="row g-2">
          <div class="col-md-5"><label class="form-label small" for="custEditName${i}">Full name</label><input id="custEditName${i}" class="form-control" data-field="fullName" value="${esc(p.fullName)}" required maxlength="100"></div>
          <div class="col-md-2"><label class="form-label small" for="custEditAge${i}">Age</label><input id="custEditAge${i}" type="number" min="1" max="120" class="form-control" data-field="age" value="${esc(p.age)}" required></div>
          <div class="col-md-2"><label class="form-label small" for="custEditGender${i}">Gender</label><select id="custEditGender${i}" class="form-select" data-field="gender" required>${["Male","Female","Other"].map(g=>`<option ${p.gender===g?'selected':''}>${g}</option>`).join("")}</select></div>
          <div class="col-md-3"><label class="form-label small" for="custEditSeat${i}">Seat number</label><input id="custEditSeat${i}" class="form-control" data-field="seatNumber" value="${esc(p.seatNumber)}" required maxlength="15"></div>
        </div>
      </div>`).join("");
    bootstrap.Modal.getOrCreateInstance(document.getElementById("customerEditBookingModal")).show();
  }

  async function saveCustomerBookingEdits(e) {
    e.preventDefault();
    const booking = state.editingCustomerBooking;
    if (!booking) return;
    const errorEl = document.getElementById("customerEditError");
    errorEl.classList.add("d-none");
    const journeyDate = document.getElementById("customerEditDate").value;
    const mobileNumber = document.getElementById("customerEditMobile").value.trim();
    const email = document.getElementById("customerEditEmail").value.trim();
    const passengers = [...document.querySelectorAll(".customer-edit-passenger")].map(row => ({
      fullName: row.querySelector('[data-field="fullName"]').value.trim(),
      age: Number(row.querySelector('[data-field="age"]').value),
      gender: row.querySelector('[data-field="gender"]').value,
      seatNumber: row.querySelector('[data-field="seatNumber"]').value.trim()
    }));
    if (!journeyDate || !mobileNumber || !email || passengers.some(p => !p.fullName || !p.seatNumber || !Number.isInteger(p.age) || p.age < 1 || p.age > 120)) {
      errorEl.textContent = "Please complete all fields with valid passenger details.";
      errorEl.classList.remove("d-none"); return;
    }
    const saveButton = document.getElementById("customerEditSave");
    saveButton.disabled = true; saveButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';
    try {
      await request(`/api/v1/bookings/${encodeURIComponent(booking.bookingCode)}`, {
        method: "PUT",
        body: { busId: booking.busId, journeyDate, mobileNumber, email, passengers }
      });
      bootstrap.Modal.getOrCreateInstance(document.getElementById("customerEditBookingModal")).hide();
      showToast(`Booking ${booking.bookingCode} updated successfully.`, "success");
      await lookupMyBookings(document.getElementById("myBookingQuery").value.trim());
    } catch (err) {
      errorEl.textContent = err.message || "Unable to update this booking.";
      errorEl.classList.remove("d-none");
    } finally {
      saveButton.disabled = false; saveButton.textContent = "Save Changes";
    }
  }

  async function handleContactSubmit(e) {
    e.preventDefault();
    const msgBox = document.getElementById("contactStatusMsg");
    msgBox.classList.add("d-none");

    try {
      await request("/api/v1/contact", {
        method: "POST",
        body: {
          name: document.getElementById("contactName").value.trim(),
          email: document.getElementById("contactFormEmail").value.trim(),
          phone: document.getElementById("contactPhone").value.trim(),
          subject: document.getElementById("contactSubject").value.trim(),
          message: document.getElementById("contactMessage").value.trim()
        }
      });
      e.target.reset();
      msgBox.className = "alert alert-success mt-3";
      msgBox.textContent = "Thank you! Your message has been saved and will be reviewed by our support team.";
      showToast("Inquiry submitted successfully!", "success");
    } catch (err) {
      msgBox.className = "alert alert-danger mt-3";
      msgBox.textContent = err.message;
    }
  }

  return {
    init,
    showTicketView,
    downloadTicketPdf,
    loadCitiesAndPopularRoutes
  };
})();
