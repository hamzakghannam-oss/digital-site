// src/utils/seed.js
//
// Resets the JSON data store to its seeded demo state. Run with:
//   npm run seed

import "dotenv/config";
import fs from "node:fs";
import { DB_FILE, getDB } from "../config/db.js";

if (fs.existsSync(DB_FILE)) {
  fs.unlinkSync(DB_FILE);
  console.log(`Removed existing database file at ${DB_FILE}`);
}

const db = await getDB();
console.log("Database re-seeded with demo data:");
console.log(`  users:           ${db.data.users.length}`);
console.log(`  currencies:      ${db.data.currencies.length}`);
console.log(`  courses:         ${db.data.courses.length}`);
console.log(`  experts:         ${db.data.experts.length}`);
console.log(`  recommendations: ${db.data.recommendations.length}`);
console.log("\nDemo accounts:");
console.log("  admin@digitalsite.test     / Admin@12345  (role: admin)");
console.log("  beginner@digitalsite.test  / Demo@12345   (role: beginner)");
