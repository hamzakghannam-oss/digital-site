// src/routes/experts.routes.js
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { body, validationResult } from "express-validator";
import { getDB } from "../config/db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/", async (req, res) => {
  const db = await getDB();
  res.json({ data: db.data.experts });
});

router.post(
  "/",
  requireAuth,
  requireRole("admin"),
  [body("name").trim().notEmpty(), body("content").trim().notEmpty()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });

    const db = await getDB();
    const { name, title = null, content, image = null } = req.body;
    const expert = { id: randomUUID(), name, title, content, image };
    db.data.experts.push(expert);
    await db.write();
    res.status(201).json({ data: expert });
  }
);

router.delete("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const db = await getDB();
  const before = db.data.experts.length;
  db.data.experts = db.data.experts.filter((e) => e.id !== req.params.id);
  if (db.data.experts.length === before) {
    return res.status(404).json({ error: "Expert not found." });
  }
  await db.write();
  res.status(204).send();
});

export default router;
