// Renames a role for users already saved in the database.
// Use it after changing a value in src/config/roles.js.
// Usage:
//   npm run rename-role -- seller provider
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/database.js";

const [from, to] = process.argv.slice(2);

if (!from || !to) {
  console.error("Usage: npm run rename-role -- <old role> <new role>");
  process.exit(1);
}

await connectDatabase();

// Raw collection update, so the model's role list does not block the old value
const result = await mongoose.connection.db
  .collection("users")
  .updateMany({ role: from }, { $set: { role: to } });

console.log(`Changed ${result.modifiedCount} user(s) from "${from}" to "${to}".`);
await mongoose.connection.close();
