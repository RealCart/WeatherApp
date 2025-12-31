const axios = require("axios");

const NEWS_BASE = "https://newsapi.org/v2/top-headlines";

async function getTopNews({ city, countryCode, apiKey, pageSize = 6 }) {
  const q = city;
  const res = await axios.get(NEWS_BASE, {
    params: {
      q,
      country: countryCode || undefined,
      pageSize,
    },
    headers: {
      "X-Api-Key": apiKey,
    },
    timeout: 10000,
  });

  const articles = Array.isArray(res.data?.articles) ? res.data.articles : [];
  return articles.map(a => ({
    title: a.title || null,
    url: a.url || null,
    source: a.source?.name || null,
    publishedAt: a.publishedAt || null,
    description: a.description || null,
    urlToImage: a.urlToImage || null,
  }));
}

module.exports = { getTopNews };
