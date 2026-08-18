import express from "express";
import cors from "cors";
import pg from "pg";

const { Pool } = pg;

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

// DATABASE_URL comes from Supabase (click "Connect" on your project dashboard
// -> "Session pooler" tab, which works over plain IPv4 and suits a
// persistent server like this one, unlike the transaction pooler which is
// meant for serverless/edge functions).
if (!process.env.DATABASE_URL) {
  console.warn(
    "WARNING: DATABASE_URL is not set. Set it to your Supabase connection string " +
      "(see backend/.env.example) or the API will fail on every request."
  );
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

// One row holds the whole problems array as JSONB - mirrors the simple
// GET/PUT-whole-list shape the frontend already uses, just backed by a
// real database instead of a local file, so nothing is lost on restart.
async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS problems_store (
      id INT PRIMARY KEY DEFAULT 1,
      data JSONB NOT NULL DEFAULT '[]'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
  await pool.query(`
    INSERT INTO problems_store (id, data)
    VALUES (1, '[]'::jsonb)
    ON CONFLICT (id) DO NOTHING;
  `);
}

app.get("/api/problems", async (req, res) => {
  try {
    const result = await pool.query("SELECT data FROM problems_store WHERE id = 1");
    res.json(result.rows[0]?.data ?? []);
  } catch (e) {
    console.error("GET /api/problems failed", e);
    res.status(500).json({ error: "Failed to load problems" });
  }
});

app.put("/api/problems", async (req, res) => {
  if (!Array.isArray(req.body)) {
    return res.status(400).json({ error: "Expected an array of problems" });
  }
  try {
    await pool.query(
      `UPDATE problems_store SET data = $1, updated_at = now() WHERE id = 1`,
      [JSON.stringify(req.body)]
    );
    res.json({ ok: true });
  } catch (e) {
    console.error("PUT /api/problems failed", e);
    res.status(500).json({ error: "Failed to save problems" });
  }
});

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, db: "connected" });
  } catch (e) {
    res.status(500).json({ ok: false, db: "unreachable" });
  }
});

const PORT = process.env.PORT || 4000;

ensureTable()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`DSA tracker backend running on http://localhost:${PORT}`);
    });
  })
  .catch((e) => {
    console.error("Failed to set up database table:", e);
    process.exit(1);
  });
