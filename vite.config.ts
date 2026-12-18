import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Під час розробки всі запити /api/... перенаправляються на Python-сервер.
// Тому браузер бачить одну адресу, і налаштовувати CORS не потрібно.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:8000",
    },
  },
});
