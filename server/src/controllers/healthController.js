import { env } from "../config/env.js";
import { getDbStatus } from "../config/db.js";

// GET /api/health
// Reports that the API process is alive. Intentionally does NOT touch the database.
export const getHealth = (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "ProofLoop API",
    environment: env.nodeEnv,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};

// GET /api/health/db
// Verifies database connectivity. 200 = reachable, 503 = not reachable.
export const getDbHealth = async (req, res) => {
  const database = await getDbStatus();

  res.status(database.connected ? 200 : 503).json({
    status: database.connected ? "ok" : "unavailable",
    database,
    timestamp: new Date().toISOString(),
  });
};
