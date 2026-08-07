// src/routes/currency.routes.js
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { body, validationResult } from "express-validator";
import { getDB } from "../config/db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { getSignal } from "../services/tradingSignal.service.js";

const router = Router();

/** GET /api/currencies — public list of tracked currencies. */
router.get("/", async (req, res) => {
  const db = await getDB();
  res.json({ data: db.data.currencies });
});

/**
 * GET /api/currencies/:symbol/signal
 * Returns a rule-based BUY/SELL/HOLD trading signal for the given symbol.
 * Public endpoint — mirrors the platform's "auto-trading" advisory feature.
 */
router.get("/:symbol/signal", async (req, res) => {
  const db = await getDB();
  const currency = db.data.currencies.find(
    (c) => c.symbol.toLowerCase() === req.params.symbol.toLowerCase()
  );
  if (!currency) {
    return res.status(404).json({ error: "Unknown currency symbol." });
  }
  const signal = getSignal(currency.symbol, currency.value);
  res.json({ data: signal });
});

/** POST /api/currencies — admin: add a currency to the tracked list. */
router.post(
  "/",
  requireAuth,
  requireRole("admin"),
  [
    body("symbol").trim().notEmpty(),
    body("name").trim().notEmpty(),
    body("value").isFloat({ gt: 0 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });

    const db = await getDB();
    const { symbol, name, value } = req.body;
    const currency = { id: randomUUID(), symbol: symbol.toUpperCase(), name, value };
    db.data.currencies.push(currency);
    await db.write();
    res.status(201).json({ data: currency });
  }
);

/** PATCH /api/currencies/:id — admin: update a currency's value/name. */
router.patch("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const db = await getDB();
  const currency = db.data.currencies.find((c) => c.id === req.params.id);
  if (!currency) return res.status(404).json({ error: "Currency not found." });

  const { name, value } = req.body;
  if (name !== undefined) currency.name = name;
  if (value !== undefined) currency.value = value;
  await db.write();
  res.json({ data: currency });
});

/** DELETE /api/currencies/:id — admin only. */
router.delete("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const db = await getDB();
  const before = db.data.currencies.length;
  db.data.currencies = db.data.currencies.filter((c) => c.id !== req.params.id);
  if (db.data.currencies.length === before) {
    return res.status(404).json({ error: "Currency not found." });
  }
  await db.write();
  res.status(204).send();
});

export default router;
