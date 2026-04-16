import path from "node:path";
import type http from "node:http";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Proxy /api → TaskFlow API (Node/Express). Routes live under /api.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8080",
        changeOrigin: true,
        configure(proxy) {
          proxy.on("error", (_err, _req, res) => {
            const r = res as http.ServerResponse | undefined;
            if (r && !r.headersSent) {
              r.writeHead(503, { "Content-Type": "application/json; charset=utf-8" });
              r.end(
                JSON.stringify({
                  error:
                    "API is not reachable at http://127.0.0.1:8080. Run ./scripts/dev-local.sh in another terminal.",
                }),
              );
            }
          });
        },
      },
    },
  },
});
