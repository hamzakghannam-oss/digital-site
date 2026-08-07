// src/routes/auth.routes.js
import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { body, validationResult } from "express-validator";
import { getDB } from "../config/db.js";

const router = Router();

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

function publicUser(user) {
  const { password, ...rest } = user;
  return rest;
}

/**
 * POST /api/auth/register
 * body: { name, email, password, role: 'beginner' | 'investor', age?, phone?, gender? }
 */
router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required."),
    body("email").isEmail().withMessage("A valid email is required.").normalizeEmail(),
    body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters."),
    body("role")
      .optional()
      .isIn(["beginner", "investor"])
      .withMessage("Role must be 'beginner' or 'investor'."),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ errors: errors.array() });
    }

    const { name, email, password, role = "beginner", age, phone, gender } = req.body;
    const db = await getDB();

    const existing = db.data.users.find((u) => u.email === email);
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = {
      id: randomUUID(),
      name,
      email,
      password: hashed,
      role,
      age: age ?? null,
      phone: phone ?? null,
      gender: gender ?? null,
      createdAt: new Date().toISOString(),
    };

    db.data.users.push(user);
    await db.write();

    const token = signToken(user);
    return res.status(201).json({ token, user: publicUser(user) });
  }
);

/**
 * POST /api/auth/login
 * body: { email, password }
 */
router.post(
  "/login",
  [
    body("email").isEmail().withMessage("A valid email is required.").normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required."),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ errors: errors.array() });
    }

    const { email, password } = req.body;
    const db = await getDB();
    const user = db.data.users.find((u) => u.email === email);

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = signToken(user);
    return res.json({ token, user: publicUser(user) });
  }
);

/** GET /api/auth/me — return the authenticated user's profile. */
router.get("/me", async (req, res) => {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Missing token." });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const db = await getDB();
    const user = db.data.users.find((u) => u.id === payload.id);
    if (!user) return res.status(404).json({ error: "User not found." });
    return res.json({ user: publicUser(user) });
  } catch {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
});

export default router;
