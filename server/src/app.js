import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import jobRoutes from "./routes/jobRoutes.js";
import jobApplicationRoutes from "./routes/jobApplicationRoutes.js";
import jobInvitationRoutes from "./routes/jobInvitationRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import invitationRoutes from "./routes/invitationRoutes.js";
import workerRoutes from "./routes/workerRoutes.js";
import { apiLimiter } from "./middleware/rateLimiters.js";
import { requireSameOrigin } from "./middleware/requireSameOrigin.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

app.disable("x-powered-by");

// When deployed behind a reverse proxy (Render, Nginx, etc.) you will need
// app.set("trust proxy", 1); otherwise all visitors share the proxy's IP address
// and the rate limiters would treat them as one client.

// Security headers on every response, including errors. helmet's defaults suit a
// JSON API. Revisit the Content-Security-Policy if Express ever serves the website itself.
app.use(helmet());

// Global middleware
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use("/api", apiLimiter);
app.use(requireSameOrigin);
app.use(cookieParser());

// Job descriptions can be long, and non-English text uses more bytes per character,
// so the job routes get a larger body limit. Requests parsed here are skipped by the
// global parser below, which keeps its stricter 10 KB limit for every other route.
app.use("/api/jobs", express.json({ limit: "32kb" }));
app.use(express.json({ limit: "10kb" }));

// Routes
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/jobs/:jobId/applications", jobApplicationRoutes); // before /api/jobs
app.use("/api/jobs/:jobId/invitations", jobInvitationRoutes); // before /api/jobs
app.use("/api/jobs", jobRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/invitations", invitationRoutes);
app.use("/api/workers", workerRoutes);

// Error handling (must come last)
app.use(notFound);
app.use(errorHandler);

export default app;
