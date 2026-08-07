// src/config/db.js
//
// Lightweight persistence layer built on lowdb (a pure-JS, file-backed JSON
// database). This keeps the reference implementation dependency-light and
// trivial to run anywhere Node.js runs, while still mapping 1:1 onto the
// relational schema documented in Chapter 5 of the thesis (see
// docs/ARCHITECTURE.md). Swapping this module for a real RDBMS (MySQL /
// Postgres via Prisma or Sequelize) later only touches this file and the
// files in src/services/ — routes and controllers are storage-agnostic.

import { JSONFilePreset } from "lowdb/node";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE =
  process.env.DB_FILE || path.join(__dirname, "..", "data", "db.json");

/**
 * Default (seed) shape of the database. Mirrors the class diagram entities:
 * users, currency, courses, experts, recommendations, deposits.
 */
const defaultData = {
  users: [],
  currencies: [],
  courses: [],
  experts: [],
  recommendations: [],
  deposits: [],
  meta: { seededAt: null, schemaVersion: 1 },
};

let dbInstance = null;

export async function getDB() {
  if (dbInstance) return dbInstance;
  dbInstance = await JSONFilePreset(DB_FILE, defaultData);
  // First-run bootstrap: if the store is empty, seed it so the API is
  // usable immediately after `npm install && npm start` with no extra steps.
  if (dbInstance.data.users.length === 0) {
    await seedIfEmpty(dbInstance);
  }
  return dbInstance;
}

async function seedIfEmpty(db) {
  const now = new Date().toISOString();

  const adminPasswordHash = await bcrypt.hash("Admin@12345", 10);
  const demoPasswordHash = await bcrypt.hash("Demo@12345", 10);

  db.data.users.push(
    {
      id: randomUUID(),
      name: "Platform Admin",
      email: "admin@digitalsite.test",
      password: adminPasswordHash,
      role: "admin", // admin | investor | beginner
      age: null,
      phone: null,
      gender: null,
      createdAt: now,
    },
    {
      id: randomUUID(),
      name: "Demo Beginner",
      email: "beginner@digitalsite.test",
      password: demoPasswordHash,
      role: "beginner",
      age: 22,
      phone: null,
      gender: null,
      createdAt: now,
    }
  );

  db.data.experts.push(
    {
      id: randomUUID(),
      name: "Mahmoud Hamouda",
      title: "Senior Trading Advisor",
      image: null,
      content:
        "Specialist in digital-asset risk management and beginner trading education.",
    },
    {
      id: randomUUID(),
      name: "Alaa Al-Mabhouh",
      title: "Market Analyst",
      image: null,
      content: "Focuses on technical analysis and market-trend forecasting.",
    }
  );

  db.data.courses.push(
    {
      id: randomUUID(),
      name: "Crypto Trading Fundamentals",
      level: "beginner",
      content:
        "Introduces blockchain basics, wallets, exchanges, and how to place a first trade safely.",
      video: null,
      image: null,
    },
    {
      id: randomUUID(),
      name: "Technical Analysis Essentials",
      level: "investor",
      content:
        "Covers candlestick patterns, moving averages, RSI, and support/resistance analysis.",
      video: null,
      image: null,
    },
    {
      id: randomUUID(),
      name: "Risk Management & Portfolio Diversification",
      level: "investor",
      content:
        "Position sizing, stop-loss discipline, and diversification strategies for volatile markets.",
      video: null,
      image: null,
    }
  );

  db.data.currencies.push(
    { id: randomUUID(), symbol: "BTC", name: "Bitcoin", value: 62000.12 },
    { id: randomUUID(), symbol: "ETH", name: "Ethereum", value: 3400.55 },
    { id: randomUUID(), symbol: "USDT", name: "Tether", value: 1.0 },
    { id: randomUUID(), symbol: "BNB", name: "BNB", value: 570.3 },
    { id: randomUUID(), symbol: "SOL", name: "Solana", value: 145.8 }
  );

  db.data.recommendations.push({
    id: randomUUID(),
    title: "Diversify before chasing volatility",
    content:
      "New investors often overconcentrate in a single trending coin. Spreading capital across 3-5 assets with different risk profiles reduces drawdown risk.",
    createdAt: now,
  });

  db.data.meta.seededAt = now;
  await db.write();
}

export { DB_FILE };
