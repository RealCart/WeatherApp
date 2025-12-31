const axios = require("axios");

const ER_OPEN_BASE = "https://open.er-api.com/v6/latest";

function normalizeRates(data, toList) {
  const ratesObj = data?.rates || {};
  const out = {};
  for (const code of toList) {
    const v = ratesObj[code];
    out[code] = (typeof v === "number") ? v : null;
  }
  return out;
}

async function getRates({ base, to }) {
  const baseCode = (base || "USD").trim().toUpperCase();
  const toList = (Array.isArray(to) ? to : [])
    .map(x => String(x).trim().toUpperCase())
    .filter(Boolean);

  const res = await axios.get(`${ER_OPEN_BASE}/${encodeURIComponent(baseCode)}`, { timeout: 10000 });
  return {
    base: baseCode,
    last_updated_utc: res.data?.time_last_update_utc || null,
    next_update_utc: res.data?.time_next_update_utc || null,
    rates: normalizeRates(res.data, toList),
    source: "ExchangeRate-API (open.er-api.com)",
    attribution_url: "https://www.exchangerate-api.com",
  };
}

module.exports = { getRates };
