import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: "./test/setup/database.js", include: ["test/**/*.test.js"], testTimeout: 60_000, hookTimeout: 120_000,
    // Never the real .env: made-up values, mail printed instead of sent, no background jobs
    env: { NODE_ENV: "test", APP_NAME: "Test", FRONTEND_URL: "http://localhost:5190", JWT_ACCESS_SECRET: "test-only-secret-test-only-secret-0000", CLOUDINARY_CLOUD_NAME: "x", CLOUDINARY_API_KEY: "x", CLOUDINARY_API_SECRET: "x", MAIL_HOST: "localhost", MAIL_FROM_EMAIL: "test@example.com", MAIL_PASSWORD: "x", MAIL_LOG_ONLY: "true", RUN_JOBS: "false", DB_NAME: "unused" },
  },
});
