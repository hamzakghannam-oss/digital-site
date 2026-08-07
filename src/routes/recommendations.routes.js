// src/routes/recommendations.routes.js
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { body, validationResult } from "express-validator";
import { getDB } from "../config/db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", async (req, res) => {
  const db = await getDB();
  const data = [...db.data.recommendations].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  res.json({ data });
});

router.post(
  "/",
  requireAuth,
  requireRole("admin"),
  [body("title").trim().notEmpty(), body("content").trim().notEmpty()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });

    const db = await getDB();
    const { title, content } = req.body;
    const rec = { id: randomUUID(), title, content, createdAt: new Date().toISOString() };
    db.data.recommendations.push(rec);
    await db.write();
    res.status(201).json({ data: rec });
  }
);

router.delete("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const db = await getDB();
  const before = db.data.recommendations.length;
  db.data.recommendations = db.data.recommendations.filter((r) => r.id !== req.params.id);
  if (db.data.recommendations.length === before) {
    return res.status(404).json({ error: "Recommendation not found." });
  }
  await db.write();
  res.status(204).send();
});

export default router;
