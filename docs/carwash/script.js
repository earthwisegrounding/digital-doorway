/* =========================================================
   Eric Bryce's Mobile Car Wash — site + booking logic
   ---------------------------------------------------------
   EDIT HERE: prices, hours and where bookings are sent.
   ========================================================= */
const CONFIG = {
  // To receive bookings by email, create a free form at https://formspree.io
  // (or any service that accepts JSON POSTs) and paste its URL here, e.g.
  // "https://formspree.io/f/abcdwxyz". Left empty, bookings are only saved
  // in the visitor's browser (good for demos, not for running the business).
  bookingEndpoint: "",

  daysAhead: 14,              // how far out customers can book
  closedDays: [0],            // 0 = Sunday … 6 = Saturday
  openHour: 8,                // first appointment (24h)
  lastStartHour: 16,          // last appointment start (24h)
  slotMinutes: 60,
  minLeadHours: 2,            // can't book a slot starting sooner than this
};

const VEHICLES = [
  { id: "car",   name: "Car / Sedan",  sub: "Coupes, sedans, hatchbacks", surcharge: 0,
    icon: '<svg viewBox="0 0 64 36" fill="currentColor"><path d="M6 26v-6c0-2 1-3 3-3.5L16 15l7-7c1-1 2-1.5 4-1.5h12c2 0 3 .5 4 1.5l7 7 6 1.5c2 .5 3 1.5 3 3.5V26c0 1-1 2-2 2h-3a6 6 0 0 0-12 0H23a6 6 0 0 0-12 0H8c-1 0-2-1-2-2Z"/><circle cx="17" cy="28" r="4.5"/><circle cx="47" cy="28" r="4.5"/></svg>' },
  { id: "suv",   name: "SUV / Crossover", sub: "Small to full-size SUVs", surcharge: 15,
    icon: '<svg viewBox="0 0 64 36" fill="currentColor"><path d="M4 27v-9c0-2 1-3 3-3h5l5-9c.6-1 1.6-1.5 3-1.5h24c1.4 0 2.4.6 3 1.5l6 9h4c2 0 3 1 3 3v9c0 1-1 1.5-2 1.5h-3a6 6 0 0 0-12 0H23a6 6 0 0 0-12 0H6c-1 0-2-.5-2-1.5Z"/><circle cx="17" cy="28.5" r="4.5"/><circle cx="47" cy="28.5" r="4.5"/></svg>' },
  { id: "truck", name: "Truck / Van",  sub: "Pickups, minivans, vans", surcharge: 25,
    icon: '<svg viewBox="0 0 64 36" fill="currentColor"><path d="M3 27V17c0-1 1-2 2-2h22V7c0-1 1-2 2-2h14c1 0 2 .5 2.6 1.2L52 15h7c1 0 2 1 2 2v10c0 1-1 1.5-2 1.5h-4a6 6 0 0 0-12 0H22a6 6 0 0 0-12 0H5c-1 0-2-.5-2-1.5Z"/><circle cx="16" cy="28.5" r="4.5"/><circle cx="49" cy="28.5" r="4.5"/></svg>' },
];

const PACKAGES = [
  { id: "express", name: "Express Exterior", price: 39, time: "about 45 min",
    blurb: "A fast, thorough outside clean.",
    features: ["Foam pre-soak & hand wash", "Wheels, tires & tire shine", "Spot-free rinse & towel dry", "Exterior windows"] },
  { id: "signature", name: "Signature Wash", price: 79, time: "about 90 min", featured: true,
    blurb: "Inside and out — our most popular.",
    features: ["Everything in Express", "Full interior vacuum", "Dash, console & door panels wiped", "Interior & exterior glass", "Door jambs cleaned", "Spray wax for extra shine"] },
  { id: "detail", name: "Full Detail", price: 189, time: "about 3 hours",
    blurb: "A showroom reset for your car.",
    features: ["Everything in Signature", "Clay bar paint decontamination", "Hand-applied paint sealant", "Carpet & seat shampoo or leather conditioning", "Trim restoration", "Air vents & crevices detailed"] },
];

const ADDONS = [
  { id: "pet",       name: "Pet hair removal",     price: 25 },
  { id: "engine",    name: "Engine bay clean",     price: 30 },
  { id: "ceramic",   name: "Ceramic spray coat",   price: 40 },
  { id: "headlight", name: "Headlight restoration", price: 45 },
  { id: "odor",      name: "Odor eliminator",      price: 20 },
  { id: "bugtar",      name: "Bug & tar removal",    price: 15 },
];

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = (n) => `$${n}`;
const STORE_KEY = "ebmcw-bookings";
const loadBookings = () => { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch { return []; } };
const saveBooking = (b) => localStorage.setItem(STORE_KEY, JSON.stringify([...loadBookings(), b]));
const fmtTime = (h, m = 0) => new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* ---------- marketing sections ---------- */
$("#package-cards").innerHTML = PACKAGES.map((p) => `
  <article class="pkg${p.featured ? " featured" : ""}">
    ${p.featured ? '<span class="badge">Most popular</span>' : ""}
    <h3>${p.name}</h3>
    <p class="price">${money(p.price)}<small> starting</small></p>
    <p class="time">${p.blurb} · ${p.time}</p>
    <ul>${p.features.map((f) => `<li>${f}</li>`).join("")}</ul>
    <a href="#book" class="btn btn-primary" data-pick="${p.id}">Book ${p.name}</a>
  </article>`).join("");

$("#addon-list").innerHTML = ADDONS.map((a) => `<li><span>${a.name}</span><b>+${money(a.price)}</b></li>`).join("");
$("#year").textContent = new Date().getFullYear();

/* ---------- booking form ---------- */
const state = { step: 0, vehicle: null, pkg: null, addons: new Set(), date: null, time: null };
const form = $("#booking-form");

$("#vehicle-options").innerHTML = VEHICLES.map((v) => `
  <label class="choice">
    <input type="radio" name="vehicle" value="${v.id}" />
    <span class="card">${v.icon}<span class="c-title">${v.name}</span><span class="c-sub">${v.sub}${v.surcharge ? ` · +${money(v.surcharge)}` : ""}</span></span>
  </label>`).join("");

function renderPackageOptions() {
  const sur = VEHICLES.find((v) => v.id === state.vehicle)?.surcharge || 0;
  $("#package-options").innerHTML = PACKAGES.map((p) => `
    <label class="choice">
      <input type="radio" name="package" value="${p.id}" ${state.pkg === p.id ? "checked" : ""} />
      <span class="card"><span class="c-body"><span class="c-title">${p.name}${p.featured ? " ⭐" : ""}</span><span class="c-sub">${p.blurb} · ${p.time}</span></span><span class="c-price">${money(p.price + sur)}</span></span>
    </label>`).join("");
}

$("#addon-options").innerHTML = ADDONS.map((a) => `
  <label class="addon"><input type="checkbox" name="addon" value="${a.id}" /><span>${a.name}</span><span>+${money(a.price)}</span></label>`).join("");

function renderDates() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const html = [];
  for (let i = 0; i < CONFIG.daysAhead; i++) {
    const d = new Date(today); d.setDate(today.getDate() + i);
    const closed = CONFIG.closedDays.includes(d.getDay()) || availableSlots(d).length === 0;
    const key = dateKey(d);
    html.push(`<button type="button" class="date-btn" role="radio" aria-checked="${state.date === key}" data-date="${key}" ${closed ? "disabled" : ""}>
      <span class="dow">${i === 0 ? "Today" : d.toLocaleDateString([], { weekday: "short" })}</span>
      <span class="day">${d.getDate()}</span>
      <span class="mon">${d.toLocaleDateString([], { month: "short" })}</span>
    </button>`);
  }
  $("#date-options").innerHTML = html.join("");
}

function slotsFor(d) {
  const out = [];
  for (let m = CONFIG.openHour * 60; m <= CONFIG.lastStartHour * 60; m += CONFIG.slotMinutes) out.push(m);
  return out.map((m) => { const s = new Date(d); s.setHours(Math.floor(m / 60), m % 60, 0, 0); return s; });
}
function availableSlots(d) {
  const cutoff = Date.now() + CONFIG.minLeadHours * 3600e3;
  return slotsFor(d).filter((s) => s.getTime() >= cutoff);
}

function renderTimes() {
  const box = $("#time-options");
  if (!state.date) { box.innerHTML = '<p class="hint">Select a day to see open times.</p>'; return; }
  const [y, mo, da] = state.date.split("-").map(Number);
  const d = new Date(y, mo - 1, da);
  const taken = new Set(loadBookings().filter((b) => b.date === state.date).map((b) => b.time));
  const avail = new Set(availableSlots(d).map((s) => s.getTime()));
  box.innerHTML = slotsFor(d).map((s) => {
    const t = `${String(s.getHours()).padStart(2, "0")}:${String(s.getMinutes()).padStart(2, "0")}`;
    const off = !avail.has(s.getTime()) || taken.has(t);
    return `<button type="button" class="time-btn" role="radio" aria-checked="${state.time === t}" data-time="${t}" ${off ? "disabled" : ""}>${fmtTime(s.getHours(), s.getMinutes())}</button>`;
  }).join("");
}

function total() {
  const sur = VEHICLES.find((v) => v.id === state.vehicle)?.surcharge || 0;
  const pkg = PACKAGES.find((p) => p.id === state.pkg);
  const add = ADDONS.filter((a) => state.addons.has(a.id)).reduce((s, a) => s + a.price, 0);
  return pkg ? pkg.price + sur + add : 0;
}

function whenText() {
  if (!state.date) return "—";
  const [y, mo, da] = state.date.split("-").map(Number);
  const d = new Date(y, mo - 1, da);
  const day = d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  if (!state.time) return day;
  const [h, m] = state.time.split(":").map(Number);
  return `${day}, ${fmtTime(h, m)}`;
}

function updateSummary() {
  $('[data-sum="vehicle"]').textContent = VEHICLES.find((v) => v.id === state.vehicle)?.name || "—";
  $('[data-sum="package"]').textContent = PACKAGES.find((p) => p.id === state.pkg)?.name || "—";
  const adds = ADDONS.filter((a) => state.addons.has(a.id)).map((a) => a.name);
  $('[data-sum="addons"]').textContent = adds.length ? adds.join(", ") : "None";
  $('[data-sum="when"]').textContent = whenText();
  $("#sum-total").textContent = money(total());
}

function showStep(n) {
  state.step = n;
  $$(".step").forEach((s) => s.classList.toggle("active", Number(s.dataset.step) === n));
  $$(".progress li").forEach((li, i) => { li.classList.toggle("active", i === n); li.classList.toggle("done", i < n); });
  $("#prev-btn").hidden = n === 0;
  $("#next-btn").hidden = n === 3;
  $("#submit-btn").hidden = n !== 3;
  $$(".error").forEach((e) => (e.textContent = ""));
  if (n === 1) renderPackageOptions();
  if (n === 2) { renderDates(); renderTimes(); }
}

function validate(n) {
  const err = (k, msg) => { $(`[data-error="${k}"]`).textContent = msg; return false; };
  if (n === 0 && !state.vehicle) return err("vehicle", "Please choose your vehicle type.");
  if (n === 1 && !state.pkg) return err("package", "Please choose a package.");
  if (n === 2 && (!state.date || !state.time)) return err("slot", "Please pick a day and a time.");
  if (n === 3) {
    let ok = true;
    $$("input[required]", $('[data-step="3"]')).forEach((i) => {
      const bad = !i.value.trim() || (i.type === "email" && !/^\S+@\S+\.\S+$/.test(i.value)) || (i.type === "tel" && i.value.replace(/\D/g, "").length < 7);
      i.classList.toggle("invalid", bad);
      if (bad) ok = false;
    });
    if (!ok) return err("details", "Please fill in the highlighted fields.");
  }
  return true;
}

/* events */
form.addEventListener("change", (e) => {
  const t = e.target;
  if (t.name === "vehicle") { state.vehicle = t.value; }
  if (t.name === "package") { state.pkg = t.value; }
  if (t.name === "addon") { t.checked ? state.addons.add(t.value) : state.addons.delete(t.value); }
  if (t.classList.contains("invalid") && t.value.trim()) t.classList.remove("invalid");
  updateSummary();
});
$("#date-options").addEventListener("click", (e) => {
  const b = e.target.closest(".date-btn"); if (!b || b.disabled) return;
  state.date = b.dataset.date; state.time = null;
  $$(".date-btn").forEach((x) => x.setAttribute("aria-checked", x === b));
  renderTimes(); updateSummary();
});
$("#time-options").addEventListener("click", (e) => {
  const b = e.target.closest(".time-btn"); if (!b || b.disabled) return;
  state.time = b.dataset.time;
  $$(".time-btn").forEach((x) => x.setAttribute("aria-checked", x === b));
  updateSummary();
});
$("#next-btn").addEventListener("click", () => { if (validate(state.step)) showStep(state.step + 1); });
$("#prev-btn").addEventListener("click", () => showStep(state.step - 1));

// "Book X" buttons on package cards preselect the package
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-pick]"); if (!a) return;
  state.pkg = a.dataset.pick;
  updateSummary();
  if (state.step === 1) renderPackageOptions();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validate(3)) return;
  const fd = new FormData(form);
  const booking = {
    ref: "EB-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
    createdAt: new Date().toISOString(),
    vehicle: VEHICLES.find((v) => v.id === state.vehicle).name,
    package: PACKAGES.find((p) => p.id === state.pkg).name,
    addons: ADDONS.filter((a) => state.addons.has(a.id)).map((a) => a.name),
    date: state.date, time: state.time, when: whenText(),
    estimatedTotal: total(),
    name: fd.get("name").trim(), phone: fd.get("phone").trim(), email: fd.get("email").trim(),
    address: `${fd.get("address").trim()}, ${fd.get("city").trim()} ${fd.get("zip").trim()}`,
    vehicleDesc: fd.get("vehicleDesc").trim(), notes: fd.get("notes").trim(),
  };

  const btn = $("#submit-btn");
  btn.disabled = true; btn.textContent = "Booking…";
  try {
    if (CONFIG.bookingEndpoint) {
      const res = await fetch(CONFIG.bookingEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(booking),
      });
      if (!res.ok) throw new Error("Request failed");
    }
    saveBooking(booking);
    showConfirmation(booking);
  } catch {
    $('[data-error="details"]').textContent = "Sorry — we couldn't send your booking. Please try again or call us.";
  } finally {
    btn.disabled = false; btn.textContent = "Confirm booking";
  }
});

function showConfirmation(b) {
  form.hidden = true; $(".summary").hidden = true;
  $("#confirm-text").textContent = `Thanks, ${b.name.split(" ")[0]}! Your ${b.package} is set for ${b.when} at ${b.address}. We'll send a reminder to ${b.email} and text ${b.phone} when we're on the way. Estimated total: ${money(b.estimatedTotal)}.`;
  $("#confirm-ref").textContent = b.ref;
  $("#confirmation").hidden = false;
  $("#book").scrollIntoView({ behavior: "smooth" });
}

$("#new-booking").addEventListener("click", () => {
  form.reset();
  Object.assign(state, { vehicle: null, pkg: null, addons: new Set(), date: null, time: null });
  $("#confirmation").hidden = true; form.hidden = false; $(".summary").hidden = false;
  showStep(0); updateSummary();
});

showStep(0);
updateSummary();
