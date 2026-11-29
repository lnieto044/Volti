import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // La API corre en el puerto 4000; Vite le reenvía todo lo que empieza con /api.
    proxy: { "/api": "http://localhost:4000" },
    fs: { allow: [".."] },
  },
});
