// src/app.js
import express from "express";
import cors from "cors";
import morgan from "morgan";
import path from "node:path";
import { fileURLToPath } from "node:url";

import authRoutes from "./routes/auth.routes.js";
import currencyRoutes from "./routes/currency.routes.js";
import coursesRoutes from "./routes/courses.routes.js";
import expertsRoutes from "./routes/experts.routes.js";
import recommendationsRoutes from "./routes/recommendations.routes.js";
import depositRoutes from "./routes/deposit.routes.js";
import adminRoutes from "./routes/admin.routes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());
  if (process.env.NODE_ENV !== "test") {
    app.use(morgan("dev"));
  }

  // Static demo frontend (public/index.html) — a minimal client that
  // exercises every API endpoint below. Not required to use the API.
  app.use(express.static(path.join(__dirname, "..", "public")));

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/currencies", currencyRoutes);
  app.use("/api/courses", coursesRoutes);
  app.use("/api/experts", expertsRoutes);
  app.use("/api/recommendations", recommendationsRoutes);
  app.use("/api/deposits", depositRoutes);
  app.use("/api/admin", adminRoutes);

  // 404 handler for unmatched API routes
  app.use("/api", (req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  // Centralized error handler
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(err.status || 500).json({
      error: err.message || "Internal server error.",
    });
  });

  return app;
}
