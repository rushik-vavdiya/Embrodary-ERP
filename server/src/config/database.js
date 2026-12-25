import mongoose from "mongoose";
import { env } from "./env.js";

// Queries inside connection.transaction() pick up the session on their own.
mongoose.set("transactionAsyncLocalStorage", true);
mongoose.set("strictQuery", true);

// dbName keeps this project in its own database, even on a shared cluster.
export const connectDatabase = async (uri = env.MONGODB_URI, dbName = env.DB_NAME) => {
  await mongoose.connect(uri, { dbName });
  // Collections and indexes must exist before the first transaction uses them
  await Promise.all(Object.values(mongoose.models).map((m) => m.init().then(() => m.createCollection())));
  if (env.NODE_ENV !== "test") console.log(`MongoDB connected (database: ${dbName})`);
};
