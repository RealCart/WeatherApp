require("dotenv").config();

const express = require("express");
const path = require("path");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

const apiRouter = require("./routes/api");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(helmet({
  crossOriginEmbedderPolicy: false,

  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "default-src": ["'self'"],
      "script-src": ["'self'", "https://unpkg.com", "https://cdn.jsdelivr.net"],
      "style-src": ["'self'", "'unsafe-inline'", "https://unpkg.com", "https://cdn.jsdelivr.net"],
      "img-src": ["'self'", "data:", "https:"],
      "connect-src": ["'self'", "https://cdn.jsdelivr.net", "https://unpkg.com"],
      "font-src": ["'self'", "data:", "https://cdn.jsdelivr.net"]
    }
  }
}));
app.use(cors());
app.use(express.json({ limit: "100kb" }));
app.use(morgan("dev"));

app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 120,
}));

app.use(express.static(path.join(__dirname, "..", "public")));

app.use("/api", apiRouter);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "API endpoint not found" });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
