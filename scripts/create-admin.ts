// scripts/create-admin.ts
// CLI Utility to generate an admin user with crypto.scrypt hashed password

import fs from "node:fs";
import path from "node:path";
import { hashPassword } from "../server/auth.js";
import { registerAdminUser } from "../server/adminApi.js";

async function main() {
  const args = process.argv.slice(2);
  const email = args[0] || "admin@planetoffilms.com";
  const password = args[1] || "admin@123";

  console.log("==================================================");
  console.log("🔐 PlanetOfFilms Admin User Creation");
  console.log("==================================================");
  console.log(`Email:    ${email}`);
  console.log(`Password: ${password}`);

  const passwordHash = await hashPassword(password);
  console.log(`Generated scrypt hash: ${passwordHash}`);

  const user = {
    id: `admin_${Date.now()}`,
    email: email.trim().toLowerCase(),
    passwordHash,
    role: "superadmin",
    createdAt: new Date().toISOString(),
  };

  // Save to admin-users.json for persistence
  const authFilePath = path.resolve(process.cwd(), "admin-users.json");
  let existingUsers: any[] = [];
  if (fs.existsSync(authFilePath)) {
    try {
      existingUsers = JSON.parse(fs.readFileSync(authFilePath, "utf8"));
    } catch {}
  }

  const existingIdx = existingUsers.findIndex((u) => u.email.toLowerCase() === user.email);
  if (existingIdx !== -1) {
    existingUsers[existingIdx] = user;
  } else {
    existingUsers.push(user);
  }

  fs.writeFileSync(authFilePath, JSON.stringify(existingUsers, null, 2), "utf8");
  registerAdminUser(user);

  console.log(`\n✅ Admin user successfully registered and saved to ${authFilePath}!`);
  console.log("==================================================\n");
}

main().catch(console.error);
