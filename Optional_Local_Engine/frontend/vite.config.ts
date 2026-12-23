import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  base: "/dashboard/",
  plugins: [react(), tailwindcss()],
  build: { outDir: "../dashboard-dist", emptyOutDir: true },
  server: { host: "127.0.0.1", port: 5173, proxy: { "/api": { target: "http://127.0.0.1:8765", changeOrigin: true, configure: proxy => { proxy.on("proxyReq", req => req.removeHeader("origin")); } } } },
});
