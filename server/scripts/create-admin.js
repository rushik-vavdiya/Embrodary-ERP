// Creates the first admin (admins cannot sign up from the website).
// Usage:
//   npm run create-admin -- "Admin Name" admin@example.com +919876543210 "StrongPass123"
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/database.js";
import { User } from "../src/modules/user/user.model.js";
import { registerSchema } from "../src/modules/auth/auth.validation.js";
import { ROLES } from "../src/config/roles.js";

const [name, email, phone, password] = process.argv.slice(2);

const parsed = registerSchema.safeParse({ name, email, phone, password, businessName: "Platform" });
if (!parsed.success) {
  console.error("Usage: npm run create-admin -- \"Name\" email phone password");
  console.error(parsed.error.issues.map((i) => `- ${i.path.join(".")}: ${i.message}`).join("\n"));
  process.exit(1);
}

await connectDatabase();

const existing = await User.findOne({ email: parsed.data.email });
if (existing?.businessId) {
  console.error("This email belongs to a business account. Use another email for the platform admin.");
} else if (existing) {
  existing.role = ROLES.SUPER_ADMIN;
  existing.isEmailVerified = true;
  existing.isActive = true;
  await existing.save();
  console.log(`${existing.email} is now an admin.`);
} else {
  const { businessName, ...person } = parsed.data;
  await User.create({ ...person, role: ROLES.SUPER_ADMIN, isEmailVerified: true });
  console.log(`Admin created: ${parsed.data.email}`);
}

await mongoose.connection.close();
