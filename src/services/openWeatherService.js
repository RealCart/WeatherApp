const axios = require("axios");

const OPENWEATHER_BASE = "https://api.openweathermap.org/data/2.5/weather";

function buildIconUrl(iconCode) {
  if (!iconCode) return null;
  return `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
}

function normalizeOpenWeatherResponse(data) {
  const main = data?.main ?? {};
  const weather0 = (data?.weather && data.weather[0]) ? data.weather[0] : {};
  const wind = data?.wind ?? {};
  const rain = data?.rain ?? {};
  const sys = data?.sys ?? {};
  const coord = data?.coord ?? {};

  return {
    city: data?.name ?? null,
    coordinates: {
      lat: coord?.lat ?? null,
      lon: coord?.lon ?? null,
    },
    temperature: main?.temp ?? null,
    feels_like: main?.feels_like ?? null,
    humidity: main?.humidity ?? null,
    pressure: main?.pressure ?? null,
    wind_speed: wind?.speed ?? null,
    country_code: sys?.country ?? null,
    description: weather0?.description ?? null,
    icon: weather0?.icon ?? null,
    icon_url: buildIconUrl(weather0?.icon),
    rain_3h: typeof rain?.["3h"] === "number" ? rain["3h"] : 0,
    fetched_at_utc: new Date().toISOString(),
    source: "OpenWeather",
  };
}

async function getWeatherByCity({ city, apiKey, units = "metric" }) {
  const res = await axios.get(OPENWEATHER_BASE, {
    params: { q: city, appid: apiKey, units },
    timeout: 10000,
  });
  return normalizeOpenWeatherResponse(res.data);
}

async function getWeatherByCoords({ lat, lon, apiKey, units = "metric" }) {
  const res = await axios.get(OPENWEATHER_BASE, {
    params: { lat, lon, appid: apiKey, units },
    timeout: 10000,
  });
  return normalizeOpenWeatherResponse(res.data);
}

module.exports = { getWeatherByCity, getWeatherByCoords };
