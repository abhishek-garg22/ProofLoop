import "./setup.js";
import mongoose from "mongoose";
import { connectDB, disconnectDB, ensureIndexes } from "../src/config/db.js";
import "../src/models/User.js"; // make sure the User model is registered

// Safety net on top of the check in env.js: never touch a non-test database.
const assertTestDatabase = () => {
  const name = mongoose.connection.name;
  if (!name || !name.endsWith("_test")) {
    throw new Error(`Refusing to run: "${name}" is not a test database`);
  }
};

export const setupDatabase = async () => {
  await connectDB();
  assertTestDatabase();
  await ensureIndexes(); // build indexes exactly the way the real server does
};

export const clearDatabase = async () => {
  assertTestDatabase();
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
};

export const teardownDatabase = async () => {
  await disconnectDB();
};
