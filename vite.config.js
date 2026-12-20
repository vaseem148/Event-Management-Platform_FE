import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    open: true,
    proxy: {
      // Keeps the browser on one origin, so no CORS and no API base URL in the client.
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
});
