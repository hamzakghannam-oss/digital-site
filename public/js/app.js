// public/js/app.js
// Minimal, dependency-free client for the Digital Site REST API.
// Every screen here maps 1:1 onto an endpoint documented in README.md.

const API = "/api";
let token = localStorage.getItem("ds_token") || null;
let currentUser = null;

// ---------- helpers ----------
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2500);
}

async function api(path, opts = {}) {
  const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { ...opts, headers });
  const isJson = res.headers.get("content-type")?.includes("application/json");
  const body = isJson ? await res.json() : null;
  if (!res.ok) {
    const message = body?.error || body?.errors?.[0]?.msg || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return body;
}

// ---------- navigation ----------
document.getElementById("nav").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-view]");
  if (!btn) return;
  document.querySelectorAll("#nav button").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById(`view-${btn.dataset.view}`).classList.add("active");
});

// ---------- currencies ----------
async function loadCurrencies() {
  const { data } = await api("/currencies");
  const list = document.getElementById("currency-list");
  list.innerHTML = data
    .map(
      (c) => `
    <div class="card currency-card" data-symbol="${c.symbol}">
      <h3>${c.name} (${c.symbol})</h3>
      <div class="price">$${Number(c.value).toLocaleString()}</div>
      <button class="signal-btn" data-symbol="${c.symbol}" data-base="${c.value}">Get trading signal</button>
      <div class="signal-output"></div>
    </div>`
    )
    .join("");
}

document.getElementById("currency-list").addEventListener("click", async (e) => {
  const btn = e.target.closest(".signal-btn");
  if (!btn) return;
  const symbol = btn.dataset.symbol;
  btn.disabled = true;
  btn.textContent = "Analyzing…";
  try {
    const { data } = await api(`/currencies/${symbol}/signal`);
    const out = btn.closest(".currency-card").querySelector(".signal-output");
    out.innerHTML = `
      <span class="signal-badge signal-${data.signal}">${data.signal}</span>
      <p class="hint">RSI(14): ${data.indicators.rsi_14d?.toFixed(1) ?? "n/a"} ·
      SMA5: ${data.indicators.sma_fast_5d?.toFixed(2) ?? "n/a"} ·
      SMA20: ${data.indicators.sma_slow_20d?.toFixed(2) ?? "n/a"}</p>
      <p class="hint">${data.reasons.join(" ")}</p>
      <p class="hint"><em>${data.disclaimer}</em></p>`;
  } catch (err) {
    toast(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Refresh signal";
  }
});

// ---------- courses ----------
async function loadCourses(level = "") {
  const { data } = await api(`/courses${level ? `?level=${level}` : ""}`);
  const list = document.getElementById("course-list");
  list.innerHTML = data
    .map(
      (c) => `
    <div class="card">
      <h3>${c.name}</h3>
      <p class="hint">Level: ${c.level}</p>
      <p>${c.content}</p>
    </div>`
    )
    .join("");
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    loadCourses(tab.dataset.level);
  });
});

// ---------- experts ----------
async function loadExperts() {
  const { data } = await api("/experts");
  document.getElementById("expert-list").innerHTML = data
    .map(
      (x) => `
    <div class="card">
      <h3>${x.name}</h3>
      <p class="hint">${x.title || ""}</p>
      <p>${x.content}</p>
    </div>`
    )
    .join("");
}

// ---------- recommendations ----------
async function loadRecommendations() {
  const { data } = await api("/recommendations");
  document.getElementById("rec-list").innerHTML = data
    .map(
      (r) => `
    <div class="card">
      <h3>${r.title}</h3>
      <p>${r.content}</p>
      <p class="hint">${new Date(r.createdAt).toLocaleString()}</p>
    </div>`
    )
    .join("");
}

// ---------- auth ----------
function renderAccount() {
  const loggedOut = document.getElementById("account-logged-out");
  const loggedIn = document.getElementById("account-logged-in");
  if (currentUser) {
    loggedOut.classList.add("hidden");
    loggedIn.classList.remove("hidden");
    document.getElementById("me-name").textContent = currentUser.name;
    document.getElementById("me-role").textContent = currentUser.role;
    document.getElementById("me-email").textContent = currentUser.email;
    loadDeposits();
  } else {
    loggedOut.classList.remove("hidden");
    loggedIn.classList.add("hidden");
  }
}

async function refreshMe() {
  if (!token) return;
  try {
    const { user } = await api("/auth/me");
    currentUser = user;
  } catch {
    token = null;
    localStorage.removeItem("ds_token");
    currentUser = null;
  }
  renderAccount();
}

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const { token: t, user } = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }),
    });
    token = t;
    currentUser = user;
    localStorage.setItem("ds_token", t);
    toast(`Welcome back, ${user.name}!`);
    renderAccount();
  } catch (err) {
    toast(err.message);
  }
});

document.getElementById("register-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const { token: t, user } = await api("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: fd.get("name"),
        email: fd.get("email"),
        password: fd.get("password"),
        role: fd.get("role"),
      }),
    });
    token = t;
    currentUser = user;
    localStorage.setItem("ds_token", t);
    toast(`Account created — welcome, ${user.name}!`);
    renderAccount();
  } catch (err) {
    toast(err.message);
  }
});

document.getElementById("logout-btn").addEventListener("click", () => {
  token = null;
  currentUser = null;
  localStorage.removeItem("ds_token");
  renderAccount();
  toast("Logged out.");
});

// ---------- deposits ----------
async function loadDeposits() {
  try {
    const { data } = await api("/deposits");
    document.getElementById("deposit-list").innerHTML = data
      .map(
        (d) => `
      <div class="card">
        <strong>${d.amount} ${d.currency}</strong>
        <p class="hint">${new Date(d.createdAt).toLocaleString()}</p>
      </div>`
      )
      .join("") || `<p class="muted">No deposits recorded yet.</p>`;
  } catch (err) {
    toast(err.message);
  }
}

document.getElementById("deposit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    await api("/deposits", {
      method: "POST",
      body: JSON.stringify({ currency: fd.get("currency"), amount: Number(fd.get("amount")) }),
    });
    e.target.reset();
    toast("Deposit recorded.");
    loadDeposits();
  } catch (err) {
    toast(err.message);
  }
});

// ---------- boot ----------
(async function init() {
  await Promise.all([loadCurrencies(), loadCourses(), loadExperts(), loadRecommendations()]);
  await refreshMe();
})();
