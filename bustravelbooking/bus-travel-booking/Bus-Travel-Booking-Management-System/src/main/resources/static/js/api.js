// Shared API & UI Utilities for RouteOne
const RouteOneApi = (() => {
  async function request(url, options = {}) {
    const config = {
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      ...options
    };
    if (config.body && typeof config.body !== "string") {
      config.body = JSON.stringify(config.body);
    }

    const res = await fetch(url, config);
    if (res.status === 204) {
      return null;
    }

    const contentType = res.headers.get("content-type") || "";
    const payload = contentType.includes("application/json")
      ? await res.json().catch(() => ({}))
      : await res.text().catch(() => "");

    if (!res.ok) {
      const msg = (payload && payload.error) ? payload.error : (typeof payload === "string" && payload ? payload : `Request failed (${res.status})`);
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return payload;
  }

  function esc(val) {
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatINR(amount) {
    const num = Number(amount) || 0;
    return "₹" + num.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  }

  function formatTime(timeStr) {
    if (!timeStr) return "—";
    const parts = String(timeStr).split(":");
    if (parts.length < 2) return timeStr;
    let h = parseInt(parts[0], 10);
    const m = parts[1];
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${String(h).padStart(2, "0")}:${m} ${ampm}`;
  }

  function formatDate(dateStr) {
    if (!dateStr) return "—";
    const d = new Date(dateStr + "T00:00:00");
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }

  function formatDateTime(dtStr) {
    if (!dtStr) return "—";
    const d = new Date(dtStr);
    if (Number.isNaN(d.getTime())) return dtStr;
    return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function todayIso(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toLocaleDateString("en-CA");
  }

  function showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const icon = type === "success" ? "bi-check-circle-fill text-success"
      : type === "error" ? "bi-exclamation-octagon-fill text-danger"
      : type === "warning" ? "bi-exclamation-triangle-fill text-warning"
      : "bi-info-circle-fill text-primary";

    const toast = document.createElement("div");
    toast.className = `ro-toast ${type}`;
    toast.innerHTML = `<i class="bi ${icon} fs-5"></i><div class="flex-grow-1 fw-medium">${esc(message)}</div>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.25s ease";
      setTimeout(() => toast.remove(), 250);
    }, 4200);
  }

  function openConfirm({ title, body, confirmLabel = "Confirm", confirmClass = "btn-danger", onConfirm }) {
    const modalEl = document.getElementById("confirmActionModal");
    document.getElementById("confirmModalTitle").textContent = title;
    document.getElementById("confirmModalBody").innerHTML = body;
    const btn = document.getElementById("confirmModalActionBtn");
    btn.textContent = confirmLabel;
    btn.className = `btn fw-bold ${confirmClass}`;

    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    const handler = async () => {
      btn.disabled = true;
      try {
        await onConfirm();
        modal.hide();
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        btn.disabled = false;
      }
    };

    const freshBtn = btn.cloneNode(true);
    btn.parentNode.replaceChild(freshBtn, btn);
    freshBtn.addEventListener("click", handler);
    modal.show();
  }

  // Reusable realistic interactive bus seat layout renderer
  function renderSeatChassis(containerEl, seatMap, selectedSet, onToggleSeat) {
    const seats = seatMap.seats || [];
    const decks = {};
    seats.forEach(s => {
      if (!decks[s.deck]) decks[s.deck] = [];
      decks[s.deck].push(s);
    });
    const deckNames = Object.keys(decks);
    const isDual = deckNames.length > 1;

    let html = `
      <div class="bus-chassis">
        <div class="driver-cab">
          <span><i class="bi bi-door-open me-1"></i> Front Entry</span>
          <span class="steering-badge"><i class="bi bi-vinyl-fill"></i> Driver Position</span>
        </div>
        <div class="deck-container ${isDual ? "dual-deck" : ""}">
    `;

    deckNames.forEach(deckName => {
      const deckSeats = decks[deckName];
      const rows = {};
      deckSeats.forEach(s => {
        if (!rows[s.rowIndex]) rows[s.rowIndex] = [];
        rows[s.rowIndex].push(s);
      });
      const isSleeper = deckSeats[0] && deckSeats[0].seatType === "SLEEPER";
      const deckLabel = deckName === "LOWER" ? "Lower Deck" : deckName === "UPPER" ? "Upper Deck" : "Seating Layout (2 + 2)";

      html += `<div class="deck-box"><div class="deck-title">${deckLabel}</div>`;
      Object.keys(rows).sort((a, b) => Number(a) - Number(b)).forEach(rIdx => {
        const rowSeats = rows[rIdx].sort((a, b) => a.colIndex - b.colIndex);
        html += `<div class="seat-row">`;
        rowSeats.forEach((seat, idx) => {
          // Insert aisle gap: after col 1 for 2+1 sleeper, after col 2 for 2+2 seater
          if ((isSleeper && idx === 1) || (!isSleeper && idx === 2)) {
            html += `<div class="seat-aisle"></div>`;
          }
          const isBooked = seat.booked;
          const isSelected = selectedSet.has(seat.seatNumber);
          const stateClass = isBooked ? "booked" : (isSelected ? "selected" : "available");
          const sleeperClass = isSleeper ? "sleeper" : "";
          const title = isBooked ? `${seat.seatNumber} (Already Booked)` : `${seat.seatNumber} (Click to ${isSelected ? "deselect" : "select"})`;
          html += `<button type="button" class="seat-btn ${sleeperClass} ${stateClass}" data-seat="${esc(seat.seatNumber)}" ${isBooked ? "disabled" : ""} title="${esc(title)}">${esc(seat.seatNumber)}</button>`;
        });
        html += `</div>`;
      });
      html += `</div>`;
    });

    html += `</div></div>`;
    containerEl.innerHTML = html;

    containerEl.querySelectorAll(".seat-btn:not([disabled])").forEach(btn => {
      btn.addEventListener("click", () => {
        onToggleSeat(btn.getAttribute("data-seat"));
      });
    });
  }

  return {
    request,
    esc,
    formatINR,
    formatTime,
    formatDate,
    formatDateTime,
    todayIso,
    showToast,
    openConfirm,
    renderSeatChassis
  };
})();
