import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// NOTE: on Render's free tier this file persists across normal restarts,
// but is reset on a fresh deploy. For guaranteed persistence, attach a
// Render Persistent Disk (paid tier) and point DATA_FILE at a path on it,
// or swap this for a real database later. Fine for personal use as-is.
const DATA_FILE = path.join(__dirname, "data.json");

const app = express();

// In production, set FRONTEND_URL to your deployed Vercel URL (e.g. https://dsa-tracker.vercel.app)
// In local dev, this env var is unset so all origins are allowed.
const FRONTEND_URL = process.env.FRONTEND_URL;
app.use(
  cors({
    origin: FRONTEND_URL ? FRONTEND_URL : true,
  })
);
app.use(express.json({ limit: "5mb" }));

function readData() {
  if (!fs.existsSync(DATA_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
  } catch {
    return [];
  }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// Get all problems
app.get("/api/problems", (req, res) => {
  res.json(readData());
});

// Replace the whole problems list (frontend sends the full array after every change)
app.put("/api/problems", (req, res) => {
  if (!Array.isArray(req.body)) {
    return res.status(400).json({ error: "Expected an array of problems" });
  }
  writeData(req.body);
  res.json({ ok: true });
});

app.get("/api/health", (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`DSA tracker backend running on http://localhost:${PORT}`);
});
