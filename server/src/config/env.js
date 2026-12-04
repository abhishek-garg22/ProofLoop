import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

// Resolve server/.env relative to this file, so it loads correctly
// no matter which folder the command is run from.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const ALLOWED_NODE_ENVS = ["development", "test", "production"];
const errors = [];

// --- NODE_ENV ---
const nodeEnv = process.env.NODE_ENV?.trim() || "development";
if (!ALLOWED_NODE_ENVS.includes(nodeEnv)) {
  errors.push(
    `NODE_ENV must be one of: ${ALLOWED_NODE_ENVS.join(", ")} (got "${nodeEnv}")`,
  );
}
const isTest = nodeEnv === "test";

// --- PORT ---
const port = Number(process.env.PORT?.trim() || "5000");
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  errors.push(
    `PORT must be a whole number between 1 and 65535 (got "${process.env.PORT}")`,
  );
}

// --- CLIENT_URL ---
const clientUrl = process.env.CLIENT_URL?.trim() || "http://localhost:5173";
try {
  new URL(clientUrl);
} catch {
  errors.push(`CLIENT_URL must be a valid URL (got "${clientUrl}")`);
}

// --- MongoDB (tests use their own database) ---
const readMongoUri = (name) => {
  const value = process.env[name]?.trim();

  if (!value) {
    errors.push(`${name} is required (see server/.env.example)`);
    return undefined;
  }
  if (!/^mongodb(\+srv)?:\/\//.test(value)) {
    errors.push(`${name} must start with "mongodb://" or "mongodb+srv://"`);
    return undefined;
  }
  if (value.includes("<") || value.includes(">")) {
    errors.push(
      `${name} still contains placeholder values like <username>. Replace them with your real Atlas details`,
    );
    return undefined;
  }
  return value;
};

const mongoUri = readMongoUri(isTest ? "MONGO_URI_TEST" : "MONGO_URI");

if (isTest && mongoUri) {
  const dbName = mongoUri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^/?]+)/)?.[1];
  if (!dbName || !dbName.endsWith("_test")) {
    errors.push(
      'MONGO_URI_TEST must point to a database whose name ends with "_test" ' +
        "(for example .../proofloop_test) so tests can never touch real data",
    );
  }
}

// --- JWT ---
const jwtSecret = process.env.JWT_SECRET?.trim();
if (!jwtSecret) {
  errors.push("JWT_SECRET is required (see server/.env.example)");
} else if (jwtSecret.includes("<") || jwtSecret.includes(">")) {
  errors.push(
    "JWT_SECRET still contains a placeholder. Generate a real secret (see server/.env.example)",
  );
} else if (jwtSecret.length < 32) {
  errors.push("JWT_SECRET must be at least 32 characters long");
}

const jwtExpiresInDays = Number(process.env.JWT_EXPIRES_IN_DAYS?.trim() || "7");
if (
  !Number.isInteger(jwtExpiresInDays) ||
  jwtExpiresInDays < 1 ||
  jwtExpiresInDays > 30
) {
  errors.push(
    `JWT_EXPIRES_IN_DAYS must be a whole number between 1 and 30 (got "${process.env.JWT_EXPIRES_IN_DAYS}")`,
  );
}

// Stop immediately with a readable message if anything is wrong.
if (errors.length > 0) {
  console.error("\nInvalid environment configuration:");
  errors.forEach((message) => console.error(`  - ${message}`));
  console.error("\nFix server/.env and restart the server.\n");
  process.exit(1);
}

// Single source of truth for configuration. Read values from here,
// never from process.env directly.
export const env = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === "production",
  isTest,
  port,
  clientUrl,
  mongoUri,
  jwtSecret,
  jwtExpiresInDays,
  // Lower cost in tests only, to keep them fast. Production uses 12.
  bcryptRounds: isTest ? 4 : 12,
});
