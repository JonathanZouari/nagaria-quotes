import { defineConfig } from 'vite';

export default defineConfig({
  build: { chunkSizeWarningLimit: 700 },
  server: { proxy: { '/api': process.env.BACKEND_URL ?? 'http://localhost:8000' } },
});
