import mongoose from "mongoose";
import { env } from "./env.js";

// Fail fast on database operations when not connected,
// instead of silently waiting (buffering) forever.
mongoose.set("bufferCommands", false);

const READY_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

// Connection event logging
mongoose.connection.on("disconnected", () =>
  console.warn("MongoDB disconnected"),
);
mongoose.connection.on("reconnected", () => console.log("MongoDB reconnected"));
mongoose.connection.on("error", (err) =>
  console.error(`MongoDB error: ${err.message}`),
);

export const connectDB = async () => {
  const connection = await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 5000, // give up after 5s if the cluster is unreachable
  });
  console.log(`MongoDB connected (database: "${connection.connection.name}")`);
  return connection;
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
};

// Returns the current database state. When connected, it also pings the
// database to prove it actually responds (not just that a socket exists).
export const getDbStatus = async () => {
  const readyState = mongoose.connection.readyState;

  const result = {
    status: READY_STATES[readyState] ?? "unknown",
    connected: readyState === 1,
    database: mongoose.connection.name || null,
    pingMs: null,
  };

  if (result.connected) {
    try {
      const start = Date.now();
      await mongoose.connection.db.admin().ping();
      result.pingMs = Date.now() - start;
    } catch {
      result.connected = false;
      result.status = "ping failed";
    }
  }

  return result;
};

// Builds every index declared in the Mongoose schemas, such as the UNIQUE index
// on user email. Call it after connecting.
//
// Why this exists: Mongoose normally builds indexes automatically when a model is
// created, but because bufferCommands is false (above), that automatic build fails
// silently if the model is created before the connection is ready. That depends on
// import order, and it left the database without its unique indexes. Building them
// explicitly after connecting is reliable, and any failure is reported loudly.
export const ensureIndexes = async () => {
  for (const model of Object.values(mongoose.models)) {
    await model.createIndexes();

    const indexes = await model.collection.indexes();
    const names = indexes.map((index) => index.name).join(", ");
    console.log(`Indexes ready for "${model.collection.name}": ${names}`);
  }
};
