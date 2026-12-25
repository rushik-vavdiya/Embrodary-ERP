import app from "./app.js";
import { env } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import mongoose from "mongoose";
import { startRealtime } from "./core/realtime.js";
import { startJobs } from "./modules/notification/alerts.job.js";

const start = async () => {
  try {
    await connectDatabase();
    const server = app.listen(env.PORT, () => {
      console.log(`${env.APP_NAME} API running on http://localhost:${env.PORT}`);
    });

    const io = startRealtime(server);
    if (env.RUN_JOBS) startJobs();

    // Close cleanly on Ctrl+C or when the host stops the app
    const shutdown = () => {
      io.close(async () => {
        await mongoose.connection.close();
        process.exit(0);
      });
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error("Server failed to start:", error.message);
    process.exit(1);
  }
};

start();
