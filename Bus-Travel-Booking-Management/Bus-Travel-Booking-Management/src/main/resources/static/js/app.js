const API_URL = '/api/v1/bus-bookings';

const $ = (id) => document.getElementById(id);
const form = $('bookingForm');
let allBookings = [];
const TOTAL_SEATS = 50;
const CITIES = ['Mangaluru', 'Bengaluru', 'Mysuru', 'Udupi', 'Hubballi'];

// Fills a <select> with the 5 cities. The chosen city is disabled in the paired
// select so source and destination can never be the same.
function fillCities(id, placeholder) {
  $(id).innerHTML = `<option value="">${placeholder}</option>` +
    CITIES.map((c) => `<option value="${c}">${c}</option>`).join('');
}
function pairCities(a, b) {
  const sync = () => {
    [[a, b], [b, a]].forEach(([from, to]) => {
      [...$(to).options].forEach((o) => { o.disabled = o.value !== '' && o.value === $(from).value; });
    });
  };
  $(a).addEventListener('change', sync);
  $(b).addEventListener('change', sync);
  return sync;
}
// Makes sure a stored city (e.g. from older data) still shows when editing.
function setCity(id, value) {
  if (value && ![...$(id).options].some((o) => o.value === value)) {
    $(id).add(new Option(value, value));
  }
  $(id).value = value;
}
fillCities('source', 'Select source');
fillCities('destination', 'Select destination');
fillCities('rSource', 'Select source');
fillCities('rDest', 'Select destination');
const syncForm = pairCities('source', 'destination');
const syncReport = pairCities('rSource', 'rDest');

// ---------- helpers ----------
function todayStr() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function showAlert(message, type = 'success') {
  const box = $('alertBox');
  box.innerHTML = `<div class="alert alert-${type} alert-dismissible fade show" role="alert">
      ${escapeHtml(message)}<button type="button" class="btn-close" data-bs-dismiss="alert"></button></div>`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  setTimeout(() => { box.innerHTML = ''; }, 6000);
}

function setLoading(on) { $('loader').style.display = on ? 'inline-block' : 'none'; }

/** Calls the API. Handles 204 (no body) and JSON error bodies. */
async function apiRequest(url, options = {}) {
  const response = await fetch(url, options);
  if (response.status === 204) return null;
  let data = null;
  const text = await response.text();
  if (text) { try { data = JSON.parse(text); } catch (e) { data = null; } }
  if (!response.ok) {
    let msg = (data && data.message) || `Request failed (HTTP ${response.status})`;
    if (data && data.details) msg += ': ' + Object.values(data.details).join('; ');
    throw new Error(msg);
  }
  return data;
}

// ---------- rendering ----------
function renderTable(list, emptyMsg = 'No bookings found.') {
  const body = $('bookingTableBody');
  if (!list.length) {
    body.innerHTML = `<tr><td colspan="9" class="text-center text-muted py-4">${escapeHtml(emptyMsg)}</td></tr>`;
    return;
  }
  body.innerHTML = list.map((b) => `
    <tr>
      <td>${b.bookingId}</td>
      <td>${escapeHtml(b.passengerName)}</td>
      <td>${escapeHtml(b.busNumber)}</td>
      <td>${escapeHtml(b.source)}</td>
      <td>${escapeHtml(b.destination)}</td>
      <td>${escapeHtml(b.travelDate)}</td>
      <td>${b.seatNumber}</td>
      <td>${Number(b.ticketFare).toFixed(2)}</td>
      <td class="text-nowrap">
        <button class="btn btn-sm btn-outline-primary" data-action="edit" data-id="${b.bookingId}">Edit</button>
        <button class="btn btn-sm btn-outline-danger" data-action="delete" data-id="${b.bookingId}">Delete</button>
      </td>
    </tr>`).join('');
}

// ---------- Add / View / Report boxes ----------
function setMode(mode) {
  $('addPanel').hidden = mode !== 'add';
  $('reports').hidden = mode !== 'report';
  $('records').hidden = mode === 'add' || mode === 'report';   // report results appear after a search
  $('boxAdd').classList.toggle('active', mode === 'add');
  $('boxView').classList.toggle('active', mode === 'view');
  $('boxReport').classList.toggle('active', mode === 'report');
  if (mode === 'view') loadAll();
  if (mode === 'add') renderSeats();
}

// ---------- seat picker (booked seats are not shown) ----------
function bookedSeats() {
  const bus = $('busNumber').value.trim().toUpperCase();
  const date = $('travelDate').value;
  const editing = $('bookingId').value;
  const set = new Set();
  if (!bus || !date) return set;
  allBookings.forEach((b) => {
    if (String(b.busNumber).toUpperCase() === bus && b.travelDate === date
        && String(b.bookingId) !== String(editing)) set.add(Number(b.seatNumber));
  });
  return set;
}

function renderSeats() {
  const grid = $('seatGrid');
  if (!$('busNumber').value.trim() || !$('travelDate').value) {
    grid.innerHTML = '<span class="seat-note">Enter bus number and travel date to see free seats.</span>';
    $('seatHint').textContent = '';
    $('seatNumber').value = '';
    return;
  }
  const booked = bookedSeats();
  if (booked.has(Number($('seatNumber').value))) $('seatNumber').value = '';
  const free = [];
  for (let n = 1; n <= TOTAL_SEATS; n++) if (!booked.has(n)) free.push(n);
  if (!free.length) {
    grid.innerHTML = '<span class="seat-note">All seats are booked on this bus for this date.</span>';
    $('seatHint').textContent = '';
    return;
  }
  const sel = Number($('seatNumber').value);
  grid.innerHTML = free.map((n) =>
    `<button type="button" class="seat-btn${n === sel ? ' selected' : ''}" data-seat="${n}">${n}</button>`).join('');
  $('seatHint').textContent = `${free.length} of ${TOTAL_SEATS} seats available`;
}

$('seatGrid').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-seat]');
  if (!btn) return;
  $('seatNumber').value = btn.dataset.seat;
  $('seatGrid').querySelectorAll('.seat-btn').forEach((b) => b.classList.toggle('selected', b === btn));
  $('seatError').style.display = 'none';
  $('seatGrid').classList.remove('is-invalid');
});
['busNumber', 'travelDate'].forEach((id) => $(id).addEventListener('input', renderSeats));

function updateStats() {
  const today = todayStr();
  $('statTotal').textContent = allBookings.length;
  $('statToday').textContent = allBookings.filter((b) => b.travelDate === today).length;
  $('statUpcoming').textContent = allBookings.filter((b) => b.travelDate > today).length;
}

// ---------- data loading ----------
async function loadAll(showTitle = true) {
  setLoading(true);
  try {
    allBookings = await apiRequest(API_URL);
    renderTable(allBookings);
    updateStats();
    if (showTitle) $('tableTitle').textContent = 'All Bookings';
  } catch (e) {
    showAlert(e.message, 'danger');
  } finally { setLoading(false); }
}

async function runReport(path, params, title, emptyMsg) {
  setLoading(true);
  try {
    const data = await apiRequest(`${API_URL}/reports/${path}?${new URLSearchParams(params)}`);
    $('tableTitle').textContent = title;
    renderTable(data, emptyMsg);
    $('records').hidden = false;
  } catch (e) {
    showAlert(e.message, 'danger');
  } finally { setLoading(false); }
}

// ---------- form ----------
function clearValidation() {
  form.querySelectorAll('.form-control, .form-select').forEach((el) => el.classList.remove('is-invalid'));
  $('seatError').style.display = 'none';
  $('seatGrid').classList.remove('is-invalid');
}

function validateForm() {
  clearValidation();
  let ok = true;
  const mark = (id, bad, msg) => {
    if (bad) { $(id).classList.add('is-invalid'); ok = false; if (msg) $('destFeedback').textContent = msg; }
  };
  const v = (id) => $(id).value.trim();
  mark('passengerName', !v('passengerName'));
  mark('busNumber', !v('busNumber'));
  mark('source', !v('source'));
  mark('destination', !v('destination'));
  if (v('source') && v('destination') && v('source').toLowerCase() === v('destination').toLowerCase()) {
    mark('destination', true, 'Source and destination must be different.');
  } else { $('destFeedback').textContent = 'Please select a destination.'; }
  mark('travelDate', !v('travelDate') || v('travelDate') < todayStr());
  const seat = Number(v('seatNumber'));
  const seatOk = v('seatNumber') !== '' && Number.isInteger(seat) && seat >= 1 && seat <= TOTAL_SEATS
    && !bookedSeats().has(seat);
  if (!seatOk) { ok = false; $('seatError').style.display = 'block'; $('seatGrid').classList.add('is-invalid'); }
  mark('ticketFare', !(Number(v('ticketFare')) > 0));
  return ok;
}

function resetForm() {
  form.reset();
  clearValidation();
  $('bookingId').value = '';
  $('formTitle').textContent = 'Add New Booking';
  $('submitBtn').textContent = 'Book Ticket';
  $('destFeedback').textContent = 'Please select a destination.';
  syncForm();
  renderSeats();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!validateForm()) return;
  const id = $('bookingId').value;
  const payload = {
    passengerName: $('passengerName').value.trim(),
    busNumber: $('busNumber').value.trim(),
    source: $('source').value.trim(),
    destination: $('destination').value.trim(),
    travelDate: $('travelDate').value,
    seatNumber: Number($('seatNumber').value),
    ticketFare: Number($('ticketFare').value)
  };
  setLoading(true);
  try {
    await apiRequest(id ? `${API_URL}/${id}` : API_URL, {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    showAlert(id ? 'Booking updated successfully.' : 'Ticket booked successfully.');
    resetForm();
    await loadAll();
    if (id) setMode('view');
  } catch (err) {
    showAlert(err.message, 'danger');
    await loadAll(); renderSeats();   // seat may have been taken by someone else
  } finally { setLoading(false); }
});

$('resetBtn').addEventListener('click', resetForm);

// ---------- table actions ----------
$('bookingTableBody').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const id = btn.dataset.id;
  if (btn.dataset.action === 'edit') {
    try {
      const b = await apiRequest(`${API_URL}/${id}`);
      $('bookingId').value = b.bookingId;
      $('passengerName').value = b.passengerName;
      $('busNumber').value = b.busNumber;
      setCity('source', b.source);
      setCity('destination', b.destination);
      syncForm();
      $('travelDate').value = b.travelDate;
      $('seatNumber').value = b.seatNumber;
      $('ticketFare').value = b.ticketFare;
      $('formTitle').textContent = `Edit Booking #${b.bookingId}`;
      $('submitBtn').textContent = 'Update Ticket';
      setMode('add');
      renderSeats();
    } catch (err) { showAlert(err.message, 'danger'); }
  } else if (btn.dataset.action === 'delete') {
    if (!confirm(`Delete booking #${id}? This cannot be undone.`)) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
      if (!response.ok) {   // 204 has no body, so never call response.json() here
        let msg = `Delete failed (HTTP ${response.status})`;
        try { msg = (await response.json()).message || msg; } catch (x) { /* no body */ }
        throw new Error(msg);
      }
      showAlert(`Booking #${id} deleted.`);
      if ($('bookingId').value === id) resetForm();
      await loadAll();
    } catch (err) {
      showAlert(err.message, 'danger');
    } finally { setLoading(false); }
  }
});

// ---------- reports ----------
$('routeBtn').addEventListener('click', () => {
  const source = $('rSource').value.trim();
  const dest = $('rDest').value.trim();
  if (!source || !dest) return showAlert('Select both source and destination.', 'warning');
  runReport('route', { source, dest }, `Route: ${source} → ${dest}`, 'No bookings found for this route.');
});

$('dateBtn').addEventListener('click', () => {
  const travelDate = $('rDate').value;
  if (!travelDate) return showAlert('Select a travel date.', 'warning');
  runReport('date', { travelDate }, `Travel date: ${travelDate}`, 'No bookings found for this date.');
});

$('passengerBtn').addEventListener('click', () => {
  const passengerName = $('rPassenger').value.trim();
  if (!passengerName) return showAlert('Enter a passenger name.', 'warning');
  runReport('passenger', { passengerName }, `Passenger: ${passengerName}`, 'No bookings found for this passenger.');
});

$('showAllBtn').addEventListener('click', () => {
  ['rSource', 'rDest', 'rDate', 'rPassenger'].forEach((id) => { $(id).value = ''; });
  syncReport();
  $('records').hidden = true;
});

// ---------- init ----------
$('travelDate').min = todayStr();
$('boxAdd').addEventListener('click', () => { resetForm(); setMode('add'); });
$('boxView').addEventListener('click', () => setMode('view'));
$('boxReport').addEventListener('click', () => setMode('report'));
renderSeats();
loadAll();
