const os = require("os");
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const { Pool } = require("pg");

// Configuration
const PORT = Number(process.env.PORT) || 3001;
const DATABASE_URL = process.env.DATABASE_URL;

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Rate limiting for API routes
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." }
});

app.use("/api", apiLimiter);

// PostgreSQL connection pool
const pool = DATABASE_URL
  ? new Pool({ connectionString: DATABASE_URL })
  : null;

if (pool) {
  pool.on("error", (err) => {
    console.error("Unexpected PostgreSQL pool error:", err.message);
  });
}

let tableReady = false;

// Ensure the items table exists before running queries
async function ensureItemsTable() {
  if (!pool) {
    throw new Error("DATABASE_URL is not configured");
  }
  if (tableReady) {
    return;
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS items (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  tableReady = true;
}

// Retry initial DB connection on startup while PostgreSQL boots
async function initDatabaseWithRetry(retries = 5, delayMs = 2000) {
  if (!pool) {
    console.warn("DATABASE_URL is not set; skipping database initialization.");
    return;
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await ensureItemsTable();
      console.log("PostgreSQL connected and items table is ready.");
      return;
    } catch (err) {
      console.warn(
        `Database connection attempt ${attempt}/${retries} failed: ${err.message}`
      );
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
}

// Health check
async function handleHealth(_req, res) {
  let database = "not_configured";

  if (pool) {
    try {
      await pool.query("SELECT 1");
      database = "connected";
    } catch (_err) {
      database = "disconnected";
    }
  }

  res.status(200).json({
    status: "ok",
    database,
    timestamp: new Date().toISOString()
  });
}

app.get("/app/health", handleHealth);
app.get("/api/health", handleHealth);

// Get all items
app.get("/api/items", async (_req, res) => {
  try {
    await ensureItemsTable();
    const { rows } = await pool.query(
      "SELECT id, name, created_at FROM items ORDER BY id DESC;"
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error("GET /api/items error:", err.message);
    res.status(500).json({ error: "Failed to fetch items." });
  }
});

// Create item
app.post("/api/items", async (req, res) => {
  const rawName = req.body && typeof req.body.name === "string" ? req.body.name : "";
  const name = rawName.trim();

  if (!name) {
    return res.status(400).json({ error: "Item name is required." });
  }
  if (name.length > 120) {
    return res.status(400).json({ error: "Item name must be 120 characters or fewer." });
  }

  try {
    await ensureItemsTable();
    const { rows } = await pool.query(
      "INSERT INTO items (name) VALUES ($1) RETURNING id, name, created_at;",
      [name]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error("POST /api/items error:", err.message);
    res.status(500).json({ error: "Failed to create item." });
  }
});

// Delete item
app.delete("/api/items/:id", async (req, res) => {
  const { id } = req.params;

  try {
    await ensureItemsTable();
    await pool.query("DELETE FROM items WHERE id = $1", [id]);
    res.json({ message: "Item deleted" });
  } catch (err) {
    console.error("Error deleting item:", err);
    res.status(500).json({ error: "Failed to delete item" });
  }
});

// Start server
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend server running on port ${PORT}`);
  console.log(`Hostname: ${os.hostname()}`);
  initDatabaseWithRetry();
});

// Graceful shutdown
function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);
  server.close(async () => {
    if (pool) {
      await pool.end().catch(() => {});
    }
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
