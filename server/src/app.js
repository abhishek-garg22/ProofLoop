import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

app.disable("x-powered-by");

// When deployed behind a reverse proxy (Render, Nginx, etc.) you will need
// app.set("trust proxy", 1); otherwise all visitors share the proxy's IP address
// and the rate limiters would treat them as one client.

// Global middleware
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

// Routes
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);

// Error handling (must come last)
app.use(notFound);
app.use(errorHandler);

export default app;
