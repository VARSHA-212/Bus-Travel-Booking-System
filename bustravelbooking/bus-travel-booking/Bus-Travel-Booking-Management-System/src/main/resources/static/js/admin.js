// Admin Portal Controller for RouteOne
const AdminModule = (() => {
  const {
    request, esc, formatINR, formatTime, formatDate, formatDateTime,
    showToast, openConfirm, renderSeatChassis
  } = RouteOneApi;

  const state = {
    authenticated: false,
    profile: null,
    activeTab: "dashboard",
    buses: [],
    bookings: [],
    dashboardStats: null,
    statusChart: null,
    routesChart: null,
    editContext: {
      booking: null,
      selectedSeats: new Set(),
      seatMap: null,
      passengersBySeat: new Map()
    }
  };

  function init() {
    document.getElementById("adminLoginForm").addEventListener("submit", handleLogin);
    document.getElementById("adminLogoutBtn").addEventListener("click", handleLogout);
    document.getElementById("refreshDashboardBtn").addEventListener("click", loadDashboard);

    document.querySelectorAll(".admin-menu-btn[data-admin-tab]").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.adminTab));
    });

    // Admin Booking Filters
    document.getElementById("adminBookingFilterForm").addEventListener("submit", (e) => {
      e.preventDefault();
      loadBookings();
    });
    document.getElementById("clearAdminFiltersBtn").addEventListener("click", () => {
      document.getElementById("adminBookingFilterForm").reset();
      loadBookings();
    });

    // Manage Buses
    document.getElementById("openAddBusModalBtn").addEventListener("click", () => openBusModal(null));
    document.getElementById("adminBusForm").addEventListener("submit", handleSaveBus);

    // Edit Booking Modal listeners
    document.getElementById("editBusSelect").addEventListener("change", () => reloadEditSeatMap(true));
    document.getElementById("editJourneyDate").addEventListener("change", () => reloadEditSeatMap(false));
    document.getElementById("editBookingForm").addEventListener("submit", handleSaveBookingEdit);

    // Reports table search and CSV export
    document.getElementById("exportCsvReportBtn").addEventListener("click", exportBookingsCsv);
    document.getElementById("reportBookingSearch").addEventListener("input", renderReportsBookingsTable);

    checkSession();
  }

  async function checkSession() {
    try {
      const profile = await request("/api/v1/admin/auth/me");
      if (profile && profile.authenticated) {
        setAuthenticated(profile);
      } else {
        setUnauthenticated();
      }
    } catch {
      setUnauthenticated();
    }
  }

  function setAuthenticated(profile) {
    state.authenticated = true;
    state.profile = profile;
    document.getElementById("adminLoginPanel").classList.add("d-none");
    document.getElementById("adminWorkspace").classList.remove("d-none");
    document.getElementById("adminProfileName").textContent = profile.fullName || profile.username;
    document.getElementById("navAdminBtn").innerHTML = `<i class="bi bi-speedometer2"></i> <span>Admin (${esc(profile.username)})</span>`;
  }

  function setUnauthenticated() {
    state.authenticated = false;
    state.profile = null;
    document.getElementById("adminLoginPanel").classList.remove("d-none");
    document.getElementById("adminWorkspace").classList.add("d-none");
    document.getElementById("navAdminBtn").innerHTML = `<i class="bi bi-shield-lock"></i> <span>Admin Portal</span>`;
  }

  async function onEnterAdminView() {
    await checkSession();
    if (state.authenticated) {
      await switchTab(state.activeTab || "dashboard");
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    const errEl = document.getElementById("adminLoginError");
    errEl.classList.add("d-none");
    const username = document.getElementById("adminUsername").value.trim();
    const password = document.getElementById("adminPassword").value;

    try {
      const profile = await request("/api/v1/admin/auth/login", {
        method: "POST",
        body: { username, password }
      });
      setAuthenticated(profile);
      showToast("Welcome back, " + (profile.fullName || profile.username), "success");
      await switchTab("dashboard");
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("d-none");
    }
  }

  async function handleLogout() {
    try {
      await request("/api/v1/admin/auth/logout", { method: "POST" });
    } catch { /* ignore */ }
    setUnauthenticated();
    document.getElementById("adminLoginForm").reset();
    showToast("Logged out of Admin Portal.", "info");
    AppRouter.navigate("home");
  }

  async function switchTab(tab) {
    if (!state.authenticated) return;
    state.activeTab = tab;

    document.querySelectorAll(".admin-menu-btn[data-admin-tab]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.adminTab === tab);
    });
    document.querySelectorAll(".admin-tab").forEach(el => {
      el.classList.toggle("d-none", el.id !== `admin-tab-${tab}`);
    });

    if (tab === "dashboard") await loadDashboard();
    if (tab === "buses") await loadBuses();
    if (tab === "bookings") {
      await loadBuses();
      await loadBookings();
    }
    if (tab === "customers") await loadCustomers();
    if (tab === "reports") await loadReports();
  }

  async function loadDashboard() {
    try {
      const stats = await request("/api/v1/admin/dashboard");
      state.dashboardStats = stats;
      document.getElementById("kpiTotalBookings").textContent = (stats.totalBookings || 0).toLocaleString("en-IN");
      document.getElementById("kpiConfirmedBookings").textContent = (stats.confirmedBookings || 0).toLocaleString("en-IN");
      document.getElementById("kpiCancelledBookings").textContent = (stats.cancelledBookings || 0).toLocaleString("en-IN");
      document.getElementById("kpiTotalPassengers").textContent = (stats.totalPassengers || 0).toLocaleString("en-IN");
      document.getElementById("kpiAvailableBuses").textContent = (stats.totalAvailableBuses || 0).toLocaleString("en-IN");
      document.getElementById("kpiSeatsBooked").textContent = (stats.totalSeatsBooked || 0).toLocaleString("en-IN");

      renderCharts(stats);
    } catch (err) {
      if (err.status === 401) {
        setUnauthenticated();
      } else {
        showToast(err.message, "error");
      }
    }
  }

  function renderCharts(stats) {
    if (typeof Chart === "undefined") return;

    const statusCtx = document.getElementById("statusChart");
    if (state.statusChart) state.statusChart.destroy();
    state.statusChart = new Chart(statusCtx, {
      type: "doughnut",
      data: {
        labels: ["Confirmed", "Cancelled"],
        datasets: [{
          data: [stats.confirmedBookings || 0, stats.cancelledBookings || 0],
          backgroundColor: ["#16a34a", "#ef4444"],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom" } }
      }
    });

    const routesCtx = document.getElementById("routesChart");
    if (state.routesChart) state.routesChart.destroy();
    const topRoutes = stats.topRoutes || [];
    state.routesChart = new Chart(routesCtx, {
      type: "bar",
      data: {
        labels: topRoutes.length ? topRoutes.map(r => r.route) : ["No Routes"],
        datasets: [
          {
            label: "Bookings",
            data: topRoutes.length ? topRoutes.map(r => r.bookingCount) : [0],
            backgroundColor: "#2563eb",
            borderRadius: 6
          },
          {
            label: "Passengers",
            data: topRoutes.length ? topRoutes.map(r => r.passengerCount) : [0],
            backgroundColor: "#d84e55",
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
        plugins: { legend: { position: "bottom" } }
      }
    });
  }

  async function loadBuses() {
    try {
      const buses = await request("/api/v1/admin/buses");
      state.buses = buses || [];
      renderBusesTable();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function renderBusesTable() {
    const tbody = document.getElementById("adminBusesTableBody");
    if (!state.buses.length) {
      tbody.innerHTML = `<tr><td colspan="9" class="text-center py-4 text-muted">No buses found in database.</td></tr>`;
      return;
    }
    tbody.innerHTML = state.buses.map(b => `
      <tr>
        <td class="fw-bold">${esc(b.busNumber)}</td>
        <td>${esc(b.operatorName)}</td>
        <td><span class="badge bg-info-subtle text-info-emphasis">${esc(b.busType)}</span></td>
        <td>${esc(b.source)} → ${esc(b.destination)}</td>
        <td>${formatTime(b.departureTime)} – ${formatTime(b.arrivalTime)} <small class="text-muted">(${esc(b.duration)})</small></td>
        <td>${b.totalSeats}</td>
        <td class="fw-bold">${formatINR(b.fare)}</td>
        <td>
          <span class="badge ${b.active ? "bg-success-subtle text-success" : "bg-secondary-subtle text-secondary"}">
            ${b.active ? "ACTIVE" : "INACTIVE"}
          </span>
        </td>
        <td>
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-outline-primary edit-bus-btn" data-id="${b.id}" title="Edit Bus"><i class="bi bi-pencil"></i></button>
            <button type="button" class="btn btn-outline-warning toggle-bus-btn" data-id="${b.id}" title="Toggle Active/Inactive"><i class="bi bi-power"></i></button>
            <button type="button" class="btn btn-outline-danger del-bus-btn" data-id="${b.id}" title="Delete Bus"><i class="bi bi-trash"></i></button>
          </div>
        </td>
      </tr>
    `).join("");

    tbody.querySelectorAll(".edit-bus-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const bus = state.buses.find(x => x.id === Number(btn.dataset.id));
        if (bus) openBusModal(bus);
      });
    });

    tbody.querySelectorAll(".toggle-bus-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        try {
          await request(`/api/v1/admin/buses/${btn.dataset.id}/toggle`, { method: "PATCH" });
          showToast("Bus status updated.", "success");
          await loadBuses();
          CustomerModule.loadCitiesAndPopularRoutes();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    tbody.querySelectorAll(".del-bus-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        openConfirm({
          title: "Delete Bus?",
          body: "<p class='mb-0'>Are you sure you want to delete this bus from the database?</p>",
          confirmLabel: "Delete Bus",
          onConfirm: async () => {
            await request(`/api/v1/admin/buses/${id}`, { method: "DELETE" });
            showToast("Bus deleted.", "success");
            await loadBuses();
            CustomerModule.loadCitiesAndPopularRoutes();
          }
        });
      });
    });
  }

  function openBusModal(bus) {
    document.getElementById("busFormError").classList.add("d-none");
    document.getElementById("busModalTitle").textContent = bus ? `Edit Bus (${bus.busNumber})` : "Add New Bus";
    document.getElementById("busEditId").value = bus ? bus.id : "";
    document.getElementById("busOperator").value = bus ? bus.operatorName : "";
    document.getElementById("busNumber").value = bus ? bus.busNumber : "";
    document.getElementById("busType").value = bus ? bus.busType : "AC Sleeper";
    document.getElementById("busSource").value = bus ? bus.source : "";
    document.getElementById("busDestination").value = bus ? bus.destination : "";
    document.getElementById("busDepTime").value = bus ? String(bus.departureTime).slice(0, 5) : "21:00";
    document.getElementById("busArrTime").value = bus ? String(bus.arrivalTime).slice(0, 5) : "06:00";
    document.getElementById("busTotalSeats").value = bus ? bus.totalSeats : 40;
    document.getElementById("busFare").value = bus ? bus.fare : "";
    document.getElementById("busBoarding").value = bus ? bus.boardingPoint : "";
    document.getElementById("busDropping").value = bus ? bus.droppingPoint : "";
    document.getElementById("busAmenities").value = bus ? (bus.amenities || "") : "AC, WiFi, Charging Point, Live GPS";

    bootstrap.Modal.getOrCreateInstance(document.getElementById("busFormModal")).show();
  }

  async function handleSaveBus(e) {
    e.preventDefault();
    const errEl = document.getElementById("busFormError");
    errEl.classList.add("d-none");
    const id = document.getElementById("busEditId").value;

    const payload = {
      operatorName: document.getElementById("busOperator").value.trim(),
      busNumber: document.getElementById("busNumber").value.trim(),
      busType: document.getElementById("busType").value,
      source: document.getElementById("busSource").value.trim(),
      destination: document.getElementById("busDestination").value.trim(),
      departureTime: document.getElementById("busDepTime").value,
      arrivalTime: document.getElementById("busArrTime").value,
      totalSeats: Number(document.getElementById("busTotalSeats").value),
      fare: Number(document.getElementById("busFare").value),
      boardingPoint: document.getElementById("busBoarding").value.trim(),
      droppingPoint: document.getElementById("busDropping").value.trim(),
      amenities: document.getElementById("busAmenities").value.trim(),
      active: true
    };

    try {
      if (id) {
        await request(`/api/v1/admin/buses/${id}`, { method: "PUT", body: payload });
        showToast("Bus updated successfully.", "success");
      } else {
        await request("/api/v1/admin/buses", { method: "POST", body: payload });
        showToast("New bus added to fleet.", "success");
      }
      bootstrap.Modal.getInstance(document.getElementById("busFormModal")).hide();
      await loadBuses();
      CustomerModule.loadCitiesAndPopularRoutes();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("d-none");
    }
  }

  async function loadBookings() {
    const params = new URLSearchParams();
    const fields = {
      passengerName: document.getElementById("fltPassengerName").value.trim(),
      mobileNumber: document.getElementById("fltMobile").value.trim(),
      bookingId: document.getElementById("fltBookingId").value.trim(),
      source: document.getElementById("fltSource").value.trim(),
      destination: document.getElementById("fltDestination").value.trim(),
      journeyDate: document.getElementById("fltJourneyDate").value,
      bookingDate: document.getElementById("fltBookingDate").value,
      status: document.getElementById("fltStatus").value
    };
    Object.entries(fields).forEach(([k, v]) => {
      if (v && v !== "ALL") params.append(k, v);
    });

    try {
      const bookings = await request(`/api/v1/admin/bookings?${params}`);
      state.bookings = bookings || [];
      renderBookingsTable();
    } catch (err) {
      if (err.status === 401) setUnauthenticated();
      else showToast(err.message, "error");
    }
  }

  function renderBookingsTable() {
    const tbody = document.getElementById("adminBookingsTableBody");
    document.getElementById("adminRecordsCount").textContent = `${state.bookings.length} Record${state.bookings.length === 1 ? "" : "s"}`;

    if (!state.bookings.length) {
      tbody.innerHTML = `<tr><td colspan="14" class="text-center py-5 text-muted">No matching booking records found in database.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.bookings.map(b => {
      const cancelled = b.status === "CANCELLED";
      const paxExtra = b.numberOfPassengers > 1 ? ` <small class="text-muted">(+${b.numberOfPassengers - 1})</small>` : "";
      return `
        <tr>
          <td>
            <div class="fw-bold text-navy">${esc(b.bookingCode)}</div>
            <small class="text-muted">#${b.id}</small>
          </td>
          <td class="fw-semibold">${esc(b.primaryPassengerName)}${paxExtra}</td>
          <td>${esc(b.mobileNumber)}</td>
          <td>${esc(b.email)}</td>
          <td>${esc(b.source)}</td>
          <td>${esc(b.destination)}</td>
          <td>${formatDate(b.journeyDate)}</td>
          <td>
            <div>${esc(b.operatorName)}</div>
            <small class="text-muted">${esc(b.busNumber)}</small>
          </td>
          <td><span class="seat-pill">${esc(b.seatNumbers)}</span></td>
          <td class="text-center fw-bold">${b.numberOfPassengers}</td>
          <td class="fw-bold text-success">${formatINR(b.totalAmount)}</td>
          <td><small>${formatDateTime(b.bookingDate)}</small></td>
          <td><span class="status-pill ${cancelled ? "cancelled" : ""}">${esc(b.status)}</span></td>
          <td>
            <div class="d-flex gap-1">
              <button type="button" class="btn btn-sm btn-outline-secondary adm-view-btn" data-id="${b.id}" title="View Ticket & PDF"><i class="bi bi-ticket-detailed"></i></button>
              <button type="button" class="btn btn-sm btn-outline-primary adm-edit-btn" data-id="${b.id}" title="Edit Booking"><i class="bi bi-pencil-square"></i></button>
              ${!cancelled ? `<button type="button" class="btn btn-sm btn-outline-warning adm-cancel-btn" data-id="${b.id}" title="Cancel Booking & Release Seats"><i class="bi bi-x-circle"></i></button>` : ""}
              <button type="button" class="btn btn-sm btn-outline-danger adm-del-btn" data-id="${b.id}" title="Permanently Delete"><i class="bi bi-trash3"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll(".adm-view-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const b = state.bookings.find(x => x.id === Number(btn.dataset.id));
        if (b) CustomerModule.showTicketView(b, false);
      });
    });

    tbody.querySelectorAll(".adm-edit-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const b = state.bookings.find(x => x.id === Number(btn.dataset.id));
        if (b) openEditBookingModal(b);
      });
    });

    tbody.querySelectorAll(".adm-cancel-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const b = state.bookings.find(x => x.id === Number(btn.dataset.id));
        if (!b) return;
        openConfirm({
          title: `Cancel Booking ${b.bookingCode}?`,
          body: `<p>Are you sure you want to cancel <strong>${esc(b.primaryPassengerName)}</strong>'s booking?</p><p class="mb-0 small text-muted">Status will be updated to <strong>CANCELLED</strong> and seats <strong>${esc(b.seatNumbers)}</strong> will be released immediately for other customers.</p>`,
          confirmLabel: "Cancel Booking",
          confirmClass: "btn-warning",
          onConfirm: async () => {
            await request(`/api/v1/admin/bookings/${b.id}/cancel`, { method: "POST" });
            showToast(`Booking ${b.bookingCode} cancelled and seats released.`, "success");
            await Promise.all([loadBookings(), loadDashboard()]);
          }
        });
      });
    });

    tbody.querySelectorAll(".adm-del-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const b = state.bookings.find(x => x.id === Number(btn.dataset.id));
        if (!b) return;
        openConfirm({
          title: `Permanently Delete ${b.bookingCode}?`,
          body: `<p class="text-danger fw-semibold mb-1">Warning: Permanent Deletion</p><p class="mb-0 small text-muted">This will permanently remove booking <strong>${esc(b.bookingCode)}</strong> from the database and release any reserved seats. This cannot be undone.</p>`,
          confirmLabel: "Permanently Delete",
          confirmClass: "btn-danger",
          onConfirm: async () => {
            await request(`/api/v1/admin/bookings/${b.id}`, { method: "DELETE" });
            showToast(`Booking ${b.bookingCode} permanently deleted.`, "success");
            await Promise.all([loadBookings(), loadDashboard()]);
          }
        });
      });
    });
  }

  async function openEditBookingModal(booking) {
    document.getElementById("editBookingError").classList.add("d-none");
    document.getElementById("editBookingId").value = booking.id;
    document.getElementById("editModalPnr").textContent = booking.bookingCode;
    document.getElementById("editJourneyDate").value = booking.journeyDate;
    document.getElementById("editMobile").value = booking.mobileNumber;
    document.getElementById("editEmail").value = booking.email;

    if (!state.buses.length) await loadBuses();
    const busSelect = document.getElementById("editBusSelect");
    busSelect.innerHTML = state.buses.map(bus => `
      <option value="${bus.id}" ${bus.id === booking.busId ? "selected" : ""}>
        ${esc(bus.source)} → ${esc(bus.destination)} | ${esc(bus.operatorName)} (${esc(bus.busNumber)}) — ${formatINR(bus.fare)}
      </option>
    `).join("");

    state.editContext.booking = booking;
    state.editContext.selectedSeats = new Set(booking.seatList || []);
    state.editContext.passengersBySeat = new Map();
    (booking.passengers || []).forEach(p => {
      state.editContext.passengersBySeat.set(p.seatNumber, { ...p });
    });

    await reloadEditSeatMap(false);
    bootstrap.Modal.getOrCreateInstance(document.getElementById("editBookingModal")).show();
  }

  async function reloadEditSeatMap(busChanged) {
    const busId = Number(document.getElementById("editBusSelect").value);
    const journeyDate = document.getElementById("editJourneyDate").value;
    const booking = state.editContext.booking;
    if (!busId || !journeyDate || !booking) return;

    const container = document.getElementById("editSeatPickerContainer");
    container.innerHTML = `<div class="text-center py-4 small text-muted">Loading seats...</div>`;

    try {
      const seatMap = await request(`/api/v1/buses/${busId}/seats?journeyDate=${encodeURIComponent(journeyDate)}&excludeBookingId=${booking.id}`);
      state.editContext.seatMap = seatMap;

      if (busChanged) {
        // Keep only seats valid and not booked on the new bus/date
        const validAvailable = new Set((seatMap.seats || []).filter(s => !s.booked).map(s => s.seatNumber));
        state.editContext.selectedSeats = new Set(
          Array.from(state.editContext.selectedSeats).filter(s => validAvailable.has(s))
        );
      } else {
        // Remove any seat that became booked by someone else on the newly selected date
        const bookedSet = new Set(seatMap.bookedSeats || []);
        state.editContext.selectedSeats = new Set(
          Array.from(state.editContext.selectedSeats).filter(s => !bookedSet.has(s))
        );
      }

      renderEditSeatAndPassengers();
    } catch (err) {
      container.innerHTML = `<div class="alert alert-danger mb-0">${esc(err.message)}</div>`;
    }
  }

  function snapshotEditPassengerInputs() {
    document.querySelectorAll("#editPassengersList .edit-pax-row").forEach(row => {
      const seat = row.dataset.seat;
      state.editContext.passengersBySeat.set(seat, {
        seatNumber: seat,
        fullName: row.querySelector(".edit-pax-name").value,
        age: Number(row.querySelector(".edit-pax-age").value) || 25,
        gender: row.querySelector(".edit-pax-gender").value || "Male"
      });
    });
  }

  function renderEditSeatAndPassengers() {
    const { seatMap, selectedSeats, passengersBySeat, booking } = state.editContext;
    const container = document.getElementById("editSeatPickerContainer");

    renderSeatChassis(container, seatMap, selectedSeats, (seatNo) => {
      snapshotEditPassengerInputs();
      if (selectedSeats.has(seatNo)) {
        selectedSeats.delete(seatNo);
      } else {
        selectedSeats.add(seatNo);
      }
      renderEditSeatAndPassengers();
    });

    const selectedArr = Array.from(selectedSeats);
    const farePerSeat = Number(seatMap.bus.fare) || 0;
    document.getElementById("editRecalcTotal").textContent = `Total: ${formatINR(farePerSeat * selectedArr.length)}`;

    const paxListEl = document.getElementById("editPassengersList");
    if (selectedArr.length === 0) {
      paxListEl.innerHTML = `<div class="alert alert-warning small">Select at least one available seat from the seat map on the left.</div>`;
      return;
    }

    const fallbackName = booking ? booking.primaryPassengerName : "";
    paxListEl.innerHTML = selectedArr.map((seat, idx) => {
      const existing = passengersBySeat.get(seat) || { fullName: idx === 0 ? fallbackName : "", age: 25, gender: "Male" };
      return `
        <div class="border rounded-3 p-2 bg-white edit-pax-row" data-seat="${esc(seat)}">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="small fw-bold">Passenger ${idx + 1}</span>
            <span class="seat-pill">Seat ${esc(seat)}</span>
          </div>
          <div class="row g-2">
            <div class="col-6">
              <input type="text" class="form-control form-control-sm edit-pax-name" value="${esc(existing.fullName)}" placeholder="Full Name" required>
            </div>
            <div class="col-3">
              <input type="number" class="form-control form-control-sm edit-pax-age" value="${esc(existing.age)}" min="1" max="120" required>
            </div>
            <div class="col-3">
              <select class="form-select form-select-sm edit-pax-gender" required>
                <option value="Male" ${existing.gender === "Male" ? "selected" : ""}>Male</option>
                <option value="Female" ${existing.gender === "Female" ? "selected" : ""}>Female</option>
                <option value="Other" ${existing.gender === "Other" ? "selected" : ""}>Other</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }).join("");
  }

  async function handleSaveBookingEdit(e) {
    e.preventDefault();
    const errEl = document.getElementById("editBookingError");
    errEl.classList.add("d-none");

    const bookingId = document.getElementById("editBookingId").value;
    const busId = Number(document.getElementById("editBusSelect").value);
    const journeyDate = document.getElementById("editJourneyDate").value;
    const mobileNumber = document.getElementById("editMobile").value.trim();
    const email = document.getElementById("editEmail").value.trim();

    const passengers = [];
    document.querySelectorAll("#editPassengersList .edit-pax-row").forEach(row => {
      passengers.push({
        seatNumber: row.dataset.seat,
        fullName: row.querySelector(".edit-pax-name").value.trim(),
        age: Number(row.querySelector(".edit-pax-age").value),
        gender: row.querySelector(".edit-pax-gender").value
      });
    });

    if (passengers.length === 0) {
      errEl.textContent = "Please select at least one seat.";
      errEl.classList.remove("d-none");
      return;
    }

    const selectedBus = state.buses.find(b => b.id === busId);

    try {
      await request(`/api/v1/admin/bookings/${bookingId}`, {
        method: "PUT",
        body: {
          busId,
          source: selectedBus ? selectedBus.source : null,
          destination: selectedBus ? selectedBus.destination : null,
          journeyDate,
          mobileNumber,
          email,
          passengers
        }
      });

      bootstrap.Modal.getInstance(document.getElementById("editBookingModal")).hide();
      showToast("Booking updated and seat availability synchronized.", "success");
      await Promise.all([loadBookings(), loadDashboard()]);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("d-none");
    }
  }

  async function loadCustomers() {
    try {
      const customers = await request("/api/v1/admin/customers");
      const tbody = document.getElementById("adminCustomersTableBody");
      if (!customers || customers.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" class="text-center py-4 text-muted">No customer records found.</td></tr>`;
        return;
      }

      tbody.innerHTML = customers.map(c => `
        <tr>
          <td class="fw-bold">${esc(c.primaryName)}</td>
          <td>${esc(c.mobileNumber)}</td>
          <td>${esc(c.email)}</td>
          <td class="fw-bold">${c.totalBookings}</td>
          <td class="text-success fw-semibold">${c.confirmedBookings}</td>
          <td class="text-danger fw-semibold">${c.cancelledBookings}</td>
          <td>${c.totalPassengers}</td>
          <td class="fw-bold">${formatINR(c.totalSpent)}</td>
          <td>${formatDate(c.lastJourneyDate)}</td>
          <td>
            <button type="button" class="btn btn-sm btn-outline-primary cust-history-btn" data-mobile="${esc(c.mobileNumber)}">
              View Bookings
            </button>
          </td>
        </tr>
      `).join("");

      tbody.querySelectorAll(".cust-history-btn").forEach(btn => {
        btn.addEventListener("click", async () => {
          document.getElementById("adminBookingFilterForm").reset();
          document.getElementById("fltMobile").value = btn.dataset.mobile;
          await switchTab("bookings");
        });
      });
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  async function loadReports() {
    try {
      const [stats, messages, bookings] = await Promise.all([
        request("/api/v1/admin/dashboard"),
        request("/api/v1/admin/messages"),
        request("/api/v1/admin/bookings")
      ]);
      state.bookings = bookings || [];
      document.getElementById("reportTotalBookings").textContent = (stats.totalBookings || 0).toLocaleString("en-IN");
      document.getElementById("reportConfirmedBookings").textContent = (stats.confirmedBookings || 0).toLocaleString("en-IN");
      document.getElementById("reportCancelledBookings").textContent = (stats.cancelledBookings || 0).toLocaleString("en-IN");
      document.getElementById("reportTotalPassengers").textContent = (stats.totalPassengers || 0).toLocaleString("en-IN");
      document.getElementById("reportTotalRevenue").textContent = formatINR(stats.totalRevenue || 0);
      renderReportsBookingsTable();

      const routeBody = document.getElementById("reportRoutesTableBody");
      const routes = stats.topRoutes || [];
      routeBody.innerHTML = routes.length
        ? routes.map(r => `
            <tr>
              <td class="fw-semibold">${esc(r.route)}</td>
              <td>${r.bookingCount}</td>
              <td>${r.passengerCount}</td>
              <td class="fw-bold text-success">${formatINR(r.revenue)}</td>
            </tr>
          `).join("")
        : `<tr><td colspan="4" class="text-center text-muted py-3">No booking data yet.</td></tr>`;

      const msgList = document.getElementById("adminMessagesList");
      msgList.innerHTML = messages && messages.length
        ? messages.map(m => `
            <div class="border rounded-3 p-3 bg-light">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <strong>${esc(m.subject)}</strong>
                <small class="text-muted">${formatDateTime(m.createdAt)}</small>
              </div>
              <div class="small text-primary mb-1">${esc(m.name)} (${esc(m.email)}${m.phone ? " • " + esc(m.phone) : ""})</div>
              <p class="small mb-0 text-muted">${esc(m.message)}</p>
            </div>
          `).join("")
        : `<p class="text-muted small mb-0">No customer inquiries submitted yet.</p>`;
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function renderReportsBookingsTable() {
    const tbody = document.getElementById("adminReportsBookingsBody");
    if (!tbody) return;
    const q = (document.getElementById("reportBookingSearch")?.value || "").trim().toLowerCase();
    const rows = state.bookings.filter(b => [
      b.bookingCode, b.primaryPassengerName, b.mobileNumber, b.email, b.busNumber,
      b.operatorName, b.source, b.destination
    ].some(v => String(v || "").toLowerCase().includes(q)));
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="11" class="text-center text-muted py-4">No matching bookings found.</td></tr>`;
      return;
    }
    tbody.innerHTML = rows.map(b => `
      <tr>
        <td><strong>#${b.id}</strong><br><small class="text-primary fw-bold">${esc(b.bookingCode)}</small></td>
        <td>${esc(b.primaryPassengerName)}</td>
        <td>${esc(b.email)}<br><small>${esc(b.mobileNumber)}</small></td>
        <td>${esc(b.operatorName)}<br><small>${esc(b.busNumber)}</small></td>
        <td>${esc(b.source)} → ${esc(b.destination)}</td>
        <td>${formatDate(b.journeyDate)}<br><small>${formatTime(b.departureTime)}</small></td>
        <td>${b.numberOfPassengers}</td>
        <td>${esc(b.seatNumbers)}</td>
        <td class="fw-bold text-success">${formatINR(b.totalAmount)}</td>
        <td><span class="status-pill ${b.status === "CANCELLED" ? "cancelled" : ""}">${esc(b.status)}</span></td>
        <td><div class="d-flex gap-1">
          <button class="btn btn-sm btn-outline-secondary report-view" data-id="${b.id}" title="View"><i class="bi bi-eye"></i></button>
          <button class="btn btn-sm btn-outline-primary report-edit" data-id="${b.id}" title="Edit"><i class="bi bi-pencil"></i></button>
          ${b.status !== "CANCELLED" ? `<button class="btn btn-sm btn-outline-warning report-cancel" data-id="${b.id}" title="Cancel"><i class="bi bi-x-circle"></i></button>` : ""}
          <button class="btn btn-sm btn-outline-danger report-delete" data-id="${b.id}" title="Delete"><i class="bi bi-trash"></i></button>
        </div></td>
      </tr>`).join("");

    tbody.querySelectorAll(".report-view").forEach(btn => btn.addEventListener("click", () => {
      const b = state.bookings.find(x => x.id === Number(btn.dataset.id));
      if (b) CustomerModule.showTicketView(b, false);
    }));
    tbody.querySelectorAll(".report-edit").forEach(btn => btn.addEventListener("click", async () => {
      const b = state.bookings.find(x => x.id === Number(btn.dataset.id));
      if (b) { await loadBuses(); openEditBookingModal(b); }
    }));
    tbody.querySelectorAll(".report-cancel").forEach(btn => btn.addEventListener("click", () => {
      const b = state.bookings.find(x => x.id === Number(btn.dataset.id));
      if (!b) return;
      openConfirm({ title: `Cancel ${b.bookingCode}?`, body: `<p>Cancel this booking and release its reserved seats?</p>`, confirmLabel: "Cancel Booking", confirmClass: "btn-warning", onConfirm: async () => {
        await request(`/api/v1/admin/bookings/${b.id}/cancel`, { method: "POST" });
        showToast("Booking cancelled and seats released.", "success");
        await Promise.all([loadReports(), loadDashboard()]);
      }});
    }));
    tbody.querySelectorAll(".report-delete").forEach(btn => btn.addEventListener("click", () => {
      const b = state.bookings.find(x => x.id === Number(btn.dataset.id));
      if (!b) return;
      openConfirm({ title: `Delete ${b.bookingCode}?`, body: `<p>This permanently removes the booking record. Continue?</p>`, confirmLabel: "Delete Booking", confirmClass: "btn-danger", onConfirm: async () => {
        await request(`/api/v1/admin/bookings/${b.id}`, { method: "DELETE" });
        showToast("Booking deleted.", "success");
        await Promise.all([loadReports(), loadDashboard()]);
      }});
    }));
  }

  function exportBookingsCsv() {
    if (!state.bookings.length) {
      showToast("No booking records available to export.", "warning");
      return;
    }
    const headers = [
      "BookingID", "BookingCode", "Status", "PassengerName", "Mobile", "Email",
      "Source", "Destination", "JourneyDate", "Operator", "BusNumber", "Seats",
      "Passengers", "TotalAmount", "BookingDate"
    ];
    const rows = state.bookings.map(b => [
      b.id, b.bookingCode, b.status, b.primaryPassengerName, b.mobileNumber, b.email,
      b.source, b.destination, b.journeyDate, b.operatorName, b.busNumber, b.seatNumbers,
      b.numberOfPassengers, b.totalAmount, b.bookingDate
    ].map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `RouteOne-Bookings-Report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return {
    init,
    onEnterAdminView
  };
})();
