import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB, disconnectDB, ensureIndexes } from "./config/db.js";

// 1. Start the HTTP server first, so /api/health works even if MongoDB is down.
const server = app.listen(env.port, () => {
  console.log(
    `ProofLoop API running in ${env.nodeEnv} mode on http://localhost:${env.port}`,
  );
});

// 2. Connect to MongoDB, then make sure the database indexes exist.
const startDatabase = async () => {
  try {
    await connectDB();
  } catch (err) {
    // Not fatal: the API keeps running and GET /api/health/db reports the problem.
    console.error(`MongoDB connection failed: ${err.message}`);
    console.error(
      "The API is still running, but database features are unavailable. " +
        "Check MONGO_URI and Atlas Network Access, then restart the server.",
    );
    return;
  }

  try {
    await ensureIndexes();
  } catch (err) {
    // Fatal: without its unique indexes the database could accept duplicate accounts.
    console.error(`\nFailed to create database indexes: ${err.message}`);
    console.error(
      "If the message mentions a duplicate key, remove the duplicate documents " +
        "(for example, two users with the same email) and restart the server.\n",
    );
    process.exit(1);
  }
};

startDatabase();

// 3. Shut down cleanly on Ctrl+C or when the host stops the process.
const shutdown = (signal) => {
  console.log(`\n${signal} received. Shutting down...`);
  server.close(async () => {
    await disconnectDB();
    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
