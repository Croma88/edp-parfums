/**
 * Create or promote an administrator.
 *   npm run admin:create -- owner@shop.co.ke "Full Name" 'StrongPass123'
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { users } from "../src/db/schema";

async function main() {
  const [email, name, password] = process.argv.slice(2);
  if (!email || !name || !password) {
    console.error('Usage: npm run admin:create -- <email> "<full name>" <password>');
    process.exit(1);
  }
  if (password.length < 10 || !/\d/.test(password) || !/[A-Za-z]/.test(password)) {
    console.error("Use a password of at least 10 characters with letters and numbers.");
    process.exit(1);
  }
  const url = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL!;
  const pool = new Pool({ connectionString: url, ssl: /sslmode=require|supabase\.co|neon\.tech/.test(url) ? { rejectUnauthorized: false } : undefined });
  const db = drizzle(pool);
  const hash = await bcrypt.hash(password, 12);
  const existing = await db.select().from(users).where(sql`lower(${users.email}) = ${email.toLowerCase()}`);
  if (existing[0]) await db.update(users).set({ role: "admin", passwordHash: hash, name, isActive: true }).where(sql`id = ${existing[0].id}`);
  else await db.insert(users).values({ email: email.toLowerCase(), name, role: "admin", passwordHash: hash });
  console.log(`✓ ${email} is now an administrator.`);
  await pool.end();
}
main();
