const axios = require("axios");

const RESTCOUNTRIES_BASE = "https://restcountries.com/v3.1/alpha";

function normalizeCountry(data) {
  const c = Array.isArray(data) ? data[0] : data;
  if (!c) return null;

  const currencies = c.currencies || {};
  const currencyCodes = Object.keys(currencies);
  const currencyList = currencyCodes.map(code => ({
    code,
    name: currencies[code]?.name || null,
    symbol: currencies[code]?.symbol || null,
  }));

  const languagesObj = c.languages || {};
  const languages = Object.values(languagesObj);

  return {
    name: c.name?.common || null,
    official_name: c.name?.official || null,
    capital: Array.isArray(c.capital) ? c.capital[0] : (c.capital || null),
    region: c.region || null,
    subregion: c.subregion || null,
    population: c.population || null,
    flag_png: c.flags?.png || null,
    flag_svg: c.flags?.svg || null,
    timezones: c.timezones || [],
    currencies: currencyList,
    languages,
  };
}

async function getCountryFactsByAlpha2({ countryCode }) {
  const code = (countryCode || "").trim();
  const res = await axios.get(`${RESTCOUNTRIES_BASE}/${encodeURIComponent(code)}`, {
    params: {
      fields: "name,capital,region,subregion,population,flags,timezones,currencies,languages",
    },
    timeout: 10000,
  });
  return normalizeCountry(res.data);
}

module.exports = { getCountryFactsByAlpha2 };
