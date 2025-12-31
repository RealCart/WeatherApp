let map;
let marker;

const el = (id) => document.getElementById(id);

function setStatus(msg) {
  el("status").textContent = msg || "";
}

function showError(msg) {
  const box = el("errorBox");
  if (!msg) {
    box.classList.add("d-none");
    box.textContent = "";
    return;
  }
  box.textContent = msg;
  box.classList.remove("d-none");
}

function showWeatherCard(show) {
  el("weatherCard").classList.toggle("d-none", !show);
}

function fmt(n, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const num = Number(n);
  if (!Number.isFinite(num)) return "—";
  return num.toFixed(digits);
}

function initMap() {
  map = L.map("map").setView([43.238949, 76.889709], 10);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  marker = L.marker([43.238949, 76.889709]).addTo(map);
  marker.bindPopup("Almaty (default)").openPopup();
}

function updateMap(lat, lon, label) {
  if (lat == null || lon == null) return;
  const pos = [lat, lon];
  map.setView(pos, 11, { animate: true });
  marker.setLatLng(pos);
  marker.bindPopup(label || "Selected city");
}

async function apiGet(url) {
  const res = await fetch(url);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return json;
}

function renderWeather(w) {
  el("weatherCity").textContent = `${w.city || "Unknown"} (${w.country_code || "—"})`;
  el("weatherDesc").textContent = w.description || "—";
  el("weatherIcon").src = w.icon_url || "";
  el("weatherIcon").alt = w.description || "Weather";

  el("temp").textContent = `${fmt(w.temperature, 1)} °C`;
  el("feels").textContent = `${fmt(w.feels_like, 1)} °C`;
  el("humidity").textContent = `${fmt(w.humidity, 0)} %`;
  el("pressure").textContent = `${fmt(w.pressure, 0)} hPa`;
  el("wind").textContent = `${fmt(w.wind_speed, 1)} m/s`;
  el("rain").textContent = `${fmt(w.rain_3h, 1)} mm`;
  el("coords").textContent = `${fmt(w.coordinates?.lat, 4)}, ${fmt(w.coordinates?.lon, 4)}`;
  el("countryCode").textContent = w.country_code || "—";

  showWeatherCard(true);
  updateMap(w.coordinates?.lat, w.coordinates?.lon, `${w.city || "City"} (${w.country_code || ""})`);
}

function renderNews(payload) {
  const list = el("newsList");
  list.innerHTML = "";

  const articles = payload?.articles || [];
  if (!articles.length) {
    list.innerHTML = '<div class="small text-secondary">No news found for this city.</div>';
    return;
  }

  for (const a of articles) {
    const link = document.createElement("a");
    link.className = "news-item";
    link.href = a.url || "#";
    link.target = "_blank";
    link.rel = "noreferrer";

    const title = document.createElement("div");
    title.className = "fw-semibold";
    title.textContent = a.title || "Untitled";

    const meta = document.createElement("div");
    meta.className = "small muted mt-1";
    const src = a.source ? `${a.source}` : "Unknown source";
    const date = a.publishedAt ? new Date(a.publishedAt).toLocaleString() : "";
    meta.textContent = `${src}${date ? " • " + date : ""}`;

    const desc = document.createElement("div");
    desc.className = "small mt-1";
    desc.textContent = a.description || "";

    link.appendChild(title);
    link.appendChild(meta);
    if (a.description) link.appendChild(desc);

    list.appendChild(link);
  }
}

function renderFacts(f) {
  const box = el("factsBox");
  box.innerHTML = "";

  if (!f || f.error) {
    box.innerHTML = '<div class="small text-secondary">No facts available.</div>';
    return;
  }

  const left = document.createElement("div");
  left.className = "col-md-4";
  left.innerHTML = `
    <div class="d-flex align-items-center gap-2">
      ${f.flag_png ? `<img src="${f.flag_png}" alt="Flag" width="56" height="40" class="rounded border bg-white">` : ""}
      <div>
        <div class="fw-semibold">${f.name || "—"}</div>
        <div class="small text-secondary">${f.region || "—"}${f.subregion ? " • " + f.subregion : ""}</div>
      </div>
    </div>
  `;

  const right = document.createElement("div");
  right.className = "col-md-8";
  const currencies = (f.currencies || []).map(c => `${c.code}${c.name ? " — " + c.name : ""}`).join(", ") || "—";
  const languages = (f.languages || []).join(", ") || "—";

  right.innerHTML = `
    <div class="row small g-2">
      <div class="col-sm-6"><span class="text-secondary">Capital:</span> ${f.capital || "—"}</div>
      <div class="col-sm-6"><span class="text-secondary">Population:</span> ${f.population ? f.population.toLocaleString() : "—"}</div>
      <div class="col-sm-6"><span class="text-secondary">Currencies:</span> ${currencies}</div>
      <div class="col-sm-6"><span class="text-secondary">Languages:</span> ${languages}</div>
      <div class="col-12"><span class="text-secondary">Timezones:</span> ${(f.timezones || []).join(", ") || "—"}</div>
    </div>
  `;

  box.appendChild(left);
  box.appendChild(right);
}

function renderFx(fx) {
  const box = el("fxBox");
  if (!fx) {
    box.textContent = "";
    return;
  }

  const lines = [];
  lines.push(`<div><span class="text-secondary">Base:</span> <span class="fw-semibold">${fx.base}</span></div>`);
  if (fx.auto_detected_from_country?.country_name) {
    lines.push(`<div class="text-secondary">Auto-detected from: ${fx.auto_detected_from_country.country_name} (${fx.auto_detected_from_country.country_code})</div>`);
  }
  lines.push(`<div class="mt-2"><span class="text-secondary">Rates:</span></div>`);

  const rows = (fx.to || []).map(code => {
    const rate = fx.rates?.[code];
    return `<li><span class="fw-semibold">1 ${fx.base}</span> = ${rate ? rate : "—"} ${code}</li>`;
  }).join("");

  lines.push(`<ul class="mb-2">${rows}</ul>`);
  if (fx.last_updated_utc) lines.push(`<div class="text-secondary">Last update: ${fx.last_updated_utc}</div>`);
  box.innerHTML = lines.join("");
}

async function loadAllByCity(city) {
  showError("");
  setStatus("Loading...");
ƒ
  const w = await apiGet(`/api/weather?city=${encodeURIComponent(city)}`);
  renderWeather(w);

  const country = w.country_code || "";
  const [news, facts, fx] = await Promise.all([
    apiGet(`/api/news?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}`).catch(err => ({ error: err.message, articles: [] })),
    apiGet(`/api/facts?country=${encodeURIComponent(country)}`).catch(err => ({ error: err.message })),
    apiGet(`/api/currency?country=${encodeURIComponent(country)}&to=${encodeURIComponent(el("toSelect").value)}`).catch(err => ({ error: err.message })),
  ]);

  renderNews(news);
  renderFacts(facts);
  if (!fx.error) renderFx(fx);

  if (fx.error) {
    el("fxBox").innerHTML = `<div class="text-danger small">${fx.error}</div>`;
  }

  setStatus(`Updated at ${new Date().toLocaleTimeString()}`);
}

async function loadAllByCoords(lat, lon) {
  showError("");
  setStatus("Loading by geolocation...");

  const w = await apiGet(`/api/weather?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
  renderWeather(w);

  const country = w.country_code || "";
  const city = w.city || "";
  const [news, facts, fx] = await Promise.all([
    city ? apiGet(`/api/news?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}`).catch(err => ({ error: err.message, articles: [] })) : Promise.resolve({ articles: [] }),
    country ? apiGet(`/api/facts?country=${encodeURIComponent(country)}`).catch(err => ({ error: err.message })) : Promise.resolve({}),
    country ? apiGet(`/api/currency?country=${encodeURIComponent(country)}&to=${encodeURIComponent(el("toSelect").value)}`).catch(err => ({ error: err.message })) : Promise.resolve({}),
  ]);

  renderNews(news);
  renderFacts(facts);
  if (!fx.error) renderFx(fx);

  if (fx.error) el("fxBox").innerHTML = `<div class="text-danger small">${fx.error}</div>`;

  setStatus(`Updated at ${new Date().toLocaleTimeString()}`);
}

function bindEvents() {
  el("searchBtn").addEventListener("click", async () => {
    const city = el("cityInput").value.trim();
    if (!city) return showError("Please enter a city name.");
    try {
      await loadAllByCity(city);
    } catch (err) {
      showError(err.message);
      setStatus("");
    }
  });

  el("cityInput").addEventListener("keydown", async (e) => {
    if (e.key === "Enter") el("searchBtn").click();
  });

  el("demoBtn").addEventListener("click", async () => {
    el("cityInput").value = "Almaty";
    el("searchBtn").click();
  });

  el("geoBtn").addEventListener("click", () => {
    showError("");
    if (!navigator.geolocation) return showError("Geolocation is not supported by your browser.");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          await loadAllByCoords(latitude, longitude);
        } catch (err) {
          showError(err.message);
          setStatus("");
        }
      },
      (err) => showError(err.message || "Failed to get your location."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  el("refreshFxBtn").addEventListener("click", async () => {
    showError("");
    const country = el("countryCode").textContent.trim();
    if (!country || country === "—") return showError("Search a city first to detect the country.");
    try {
      const fx = await apiGet(`/api/currency?country=${encodeURIComponent(country)}&to=${encodeURIComponent(el("toSelect").value)}`);
      renderFx(fx);
    } catch (err) {
      el("fxBox").innerHTML = `<div class="text-danger small">${err.message}</div>`;
    }
  });
}

window.addEventListener("DOMContentLoaded", () => {
  initMap();
  bindEvents();
});
