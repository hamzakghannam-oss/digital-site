// src/routes/admin.routes.js
import { Router } from "express";
import { getDB } from "../config/db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth, requireRole("admin"));

function publicUser(user) {
  const { password, ...rest } = user;
  return rest;
}

/** GET /api/admin/users — list all registered users. */
router.get("/users", async (req, res) => {
  const db = await getDB();
  res.json({ data: db.data.users.map(publicUser) });
});

/** PATCH /api/admin/users/:id — edit a user's role/profile fields. */
router.patch("/users/:id", async (req, res) => {
  const db = await getDB();
  const user = db.data.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: "User not found." });

  const { name, role, age, phone, gender } = req.body;
  if (name !== undefined) user.name = name;
  if (role !== undefined) {
    if (!["admin", "investor", "beginner"].includes(role)) {
      return res.status(422).json({ error: "Invalid role." });
    }
    user.role = role;
  }
  if (age !== undefined) user.age = age;
  if (phone !== undefined) user.phone = phone;
  if (gender !== undefined) user.gender = gender;

  await db.write();
  res.json({ data: publicUser(user) });
});

/** DELETE /api/admin/users/:id — remove a user account. */
router.delete("/users/:id", async (req, res) => {
  const db = await getDB();
  const before = db.data.users.length;
  db.data.users = db.data.users.filter((u) => u.id !== req.params.id);
  if (db.data.users.length === before) {
    return res.status(404).json({ error: "User not found." });
  }
  await db.write();
  res.status(204).send();
});

/** GET /api/admin/stats — simple dashboard counters. */
router.get("/stats", async (req, res) => {
  const db = await getDB();
  res.json({
    data: {
      totalUsers: db.data.users.length,
      totalInvestors: db.data.users.filter((u) => u.role === "investor").length,
      totalBeginners: db.data.users.filter((u) => u.role === "beginner").length,
      totalCourses: db.data.courses.length,
      totalCurrencies: db.data.currencies.length,
      totalDeposits: db.data.deposits.length,
      totalDepositedByCurrency: db.data.deposits.reduce((acc, d) => {
        acc[d.currency] = (acc[d.currency] || 0) + d.amount;
        return acc;
      }, {}),
    },
  });
});

export default router;
