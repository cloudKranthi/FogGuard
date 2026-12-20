import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// When VITE_USE_MOCK=false, /api and /health are proxied to the Spring Boot backend.
const backend = process.env.BACKEND_URL || 'http://localhost:8080';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: backend, changeOrigin: true },
      '/health': { target: backend, changeOrigin: true },
    },
  },
});
