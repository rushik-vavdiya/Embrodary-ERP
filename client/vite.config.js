import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// /api requests go to the Express server, so the browser sees one address
// and the refresh cookie works without CORS trouble.
// Ports come from client/.env (CLIENT_PORT, API_URL), so several apps can run at once.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxy = { "/api": { target: env.API_URL || "http://localhost:5060", changeOrigin: true, ws: true } };
  const port = Number(env.CLIENT_PORT) || 5190;
  return {
    plugins: [react(), tailwindcss()],
    // shared/ (costing, stitch engine, languages) sits next to client/ and is used by both sides
    server: { port, strictPort: true, proxy, fs: { allow: [".."] } },
    preview: { port, strictPort: true, proxy },
    worker: { format: "es" },
    build: { chunkSizeWarningLimit: 900 },
    test: { environment: "jsdom", include: ["test/**/*.test.{js,jsx}"], globals: true, setupFiles: ["test/setup.js"], env: { VITE_APP_NAME: "Embroidery ERP" } },
  };
});
