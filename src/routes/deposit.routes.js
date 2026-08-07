// src/routes/deposit.routes.js
//
// Models the `user_has_deposit` relationship from the thesis's class
// diagram (Chapter 4.8.4 / Figure 10). Deposits are scoped to the
// authenticated user — nobody can view or create deposits on another
// account, and admins can view all deposits for oversight.

import { Router } from "express";
import { randomUUID } from "node:crypto";
import { body, validationResult } from "express-validator";
import { getDB } from "../config/db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

/** GET /api/deposits — the authenticated user's own deposits. */
router.get("/", requireAuth, async (req, res) => {
  const db = await getDB();
  const data = db.data.deposits.filter((d) => d.userId === req.user.id);
  res.json({ data });
});

/** GET /api/deposits/all — admin: view every user's deposits. */
router.get("/all", requireAuth, requireRole("admin"), async (req, res) => {
  const db = await getDB();
  res.json({ data: db.data.deposits });
});

/** POST /api/deposits — record a new deposit for the authenticated user. */
router.post(
  "/",
  requireAuth,
  [
    body("currency").trim().notEmpty().withMessage("Currency is required."),
    body("amount").isFloat({ gt: 0 }).withMessage("Amount must be a positive number."),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });

    const db = await getDB();
    const { currency, amount } = req.body;
    const deposit = {
      id: randomUUID(),
      userId: req.user.id,
      currency,
      amount,
      createdAt: new Date().toISOString(),
    };
    db.data.deposits.push(deposit);
    await db.write();
    res.status(201).json({ data: deposit });
  }
);

export default router;
