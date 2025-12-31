const express = require("express");
const { toNumber } = require("../utils/http");
const { TTLCache } = require("../utils/cache");
const { getWeatherByCity, getWeatherByCoords } = require("../services/openWeatherService");
const { getTopNews } = require("../services/newsService");
const { getCountryFactsByAlpha2 } = require("../services/countryFactsService");
const { getRates } = require("../services/exchangeRateService");

const router = express.Router();
const cache = new TTLCache();

const WEATHER_TTL_MS = 60 * 1000;        
const NEWS_TTL_MS = 5 * 60 * 1000;       
const FACTS_TTL_MS = 24 * 60 * 60 * 1000; 
const FX_TTL_MS = 6 * 60 * 60 * 1000;   

function badRequest(res, message) {
  return res.status(400).json({ error: message });
}

router.get("/weather", async (req, res, next) => {
  try {
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "Server misconfigured: OPENWEATHER_API_KEY missing" });

    const city = (req.query.city || "").trim();
    const lat = toNumber(req.query.lat);
    const lon = toNumber(req.query.lon);
    const units = (req.query.units || "metric").trim();

    if (!city && (lat === null || lon === null)) {
      return badRequest(res, "Provide either ?city=CityName or ?lat=..&lon=..");
    }

    const cacheKey = city ? `weather:city:${units}:${city.toLowerCase()}` : `weather:coords:${units}:${lat},${lon}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    let data;
    try {
      data = city
        ? await getWeatherByCity({ city, apiKey, units })
        : await getWeatherByCoords({ lat, lon, apiKey, units });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 404) return res.status(404).json({ error: "City not found" });
      if (status === 401) return res.status(500).json({ error: "OpenWeather API key is invalid (server-side)" });
      return res.status(500).json({ error: "Failed to fetch weather" });
    }

    cache.set(cacheKey, data, WEATHER_TTL_MS);
    return res.json(data);
  } catch (e) {
    next(e);
  }
});

router.get("/news", async (req, res, next) => {
  try {
    const apiKey = process.env.NEWS_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "Server misconfigured: NEWS_API_KEY missing" });

    const city = (req.query.city || "").trim();
    const countryCode = (req.query.country || "").trim().toUpperCase();
    if (!city) return badRequest(res, "Provide ?city=CityName");

    const pageSize = toNumber(req.query.limit) || 6;

    const cacheKey = `news:${(countryCode || "").toLowerCase()}:${pageSize}:${city.toLowerCase()}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    let articles;
    try {
      articles = await getTopNews({ city, countryCode, apiKey, pageSize });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 429) return res.status(500).json({ error: "News API rate limit reached. Try later." });
      if (status === 401) return res.status(500).json({ error: "News API key is invalid (server-side)" });
      return res.status(500).json({ error: "Failed to fetch news" });
    }

    const payload = { city, country: countryCode || null, count: articles.length, articles, fetched_at_utc: new Date().toISOString(), source: "NewsAPI.org" };
    cache.set(cacheKey, payload, NEWS_TTL_MS);
    return res.json(payload);
  } catch (e) {
    next(e);
  }
});

router.get("/facts", async (req, res, next) => {
  try {
    const countryCode = (req.query.country || "").trim();
    if (!countryCode) return badRequest(res, "Provide ?country=CountryCode (e.g., KZ)");

    const cacheKey = `facts:${countryCode.toUpperCase()}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    let facts;
    try {
      facts = await getCountryFactsByAlpha2({ countryCode });
      if (!facts) return res.status(404).json({ error: "Country not found" });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 404) return res.status(404).json({ error: "Country not found" });
      return res.status(500).json({ error: "Failed to fetch country facts" });
    }

    const payload = { country_code: countryCode.toUpperCase(), ...facts, fetched_at_utc: new Date().toISOString(), source: "REST Countries" };
    cache.set(cacheKey, payload, FACTS_TTL_MS);
    return res.json(payload);
  } catch (e) {
    next(e);
  }
});

router.get("/currency", async (req, res, next) => {
  try {
    const base = (req.query.base || "").trim().toUpperCase();
    const to = (req.query.to || "USD,EUR").split(",").map(s => s.trim()).filter(Boolean);
    const countryCode = (req.query.country || "").trim().toUpperCase();

    let baseCurrency = base;
    let countryInfo = null;

    if (!baseCurrency) {
      if (!countryCode) return badRequest(res, "Provide ?base=USD OR ?country=KZ (to auto-detect local currency)");
      try {
        countryInfo = await getCountryFactsByAlpha2({ countryCode });
        const firstCurrency = countryInfo?.currencies?.[0]?.code || null;
        if (!firstCurrency) return res.status(404).json({ error: "Could not detect currency for this country" });
        baseCurrency = firstCurrency;
      } catch (err) {
        const status = err?.response?.status;
        if (status === 404) return res.status(404).json({ error: "Country not found" });
        return res.status(500).json({ error: "Failed to detect local currency" });
      }
    }

    const cacheKey = `fx:${baseCurrency}:${to.join(",")}`;
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    let ratesPayload;
    try {
      ratesPayload = await getRates({ base: baseCurrency, to });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 429) return res.status(500).json({ error: "ExchangeRate-API rate limited. Try later." });
      return res.status(500).json({ error: "Failed to fetch currency rates" });
    }

    const payload = {
      base: ratesPayload.base,
      to,
      rates: ratesPayload.rates,
      last_updated_utc: ratesPayload.last_updated_utc,
      next_update_utc: ratesPayload.next_update_utc,
      source: ratesPayload.source,
      attribution_url: ratesPayload.attribution_url,
      auto_detected_from_country: countryInfo ? {
        country_code: countryCode,
        country_name: countryInfo.name,
      } : null,
      fetched_at_utc: new Date().toISOString(),
    };

    cache.set(cacheKey, payload, FX_TTL_MS);
    return res.json(payload);
  } catch (e) {
    next(e);
  }
});

module.exports = router;
