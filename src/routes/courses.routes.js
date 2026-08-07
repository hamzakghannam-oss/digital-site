// src/routes/courses.routes.js
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { body, validationResult } from "express-validator";
import { getDB } from "../config/db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

/**
 * GET /api/courses?level=beginner|investor
 * Public. Supports the platform's "guide beginner users" / "direct investor
 * users to recommendations" functional requirements (thesis §4.5).
 */
router.get("/", async (req, res) => {
  const db = await getDB();
  const { level } = req.query;
  const data = level ? db.data.courses.filter((c) => c.level === level) : db.data.courses;
  res.json({ data });
});

router.get("/:id", async (req, res) => {
  const db = await getDB();
  const course = db.data.courses.find((c) => c.id === req.params.id);
  if (!course) return res.status(404).json({ error: "Course not found." });
  res.json({ data: course });
});

router.post(
  "/",
  requireAuth,
  requireRole("admin"),
  [
    body("name").trim().notEmpty(),
    body("content").trim().notEmpty(),
    body("level").isIn(["beginner", "investor"]),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });

    const db = await getDB();
    const { name, content, level, video = null, image = null } = req.body;
    const course = { id: randomUUID(), name, content, level, video, image };
    db.data.courses.push(course);
    await db.write();
    res.status(201).json({ data: course });
  }
);

router.patch("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const db = await getDB();
  const course = db.data.courses.find((c) => c.id === req.params.id);
  if (!course) return res.status(404).json({ error: "Course not found." });
  Object.assign(course, req.body);
  await db.write();
  res.json({ data: course });
});

router.delete("/:id", requireAuth, requireRole("admin"), async (req, res) => {
  const db = await getDB();
  const before = db.data.courses.length;
  db.data.courses = db.data.courses.filter((c) => c.id !== req.params.id);
  if (db.data.courses.length === before) {
    return res.status(404).json({ error: "Course not found." });
  }
  await db.write();
  res.status(204).send();
});

export default router;
