import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
// Determine backend host and port for proxying API requests. When running
// inside Docker we set VITE_BACKEND_HOST=backend and VITE_BACKEND_PORT=8080
// via the docker-compose service. Fallback to localhost for local dev.
const apiHost = process.env.VITE_BACKEND_HOST || '127.0.0.1';
const apiPort = process.env.VITE_BACKEND_PORT || '8080';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: `http://${apiHost}:${apiPort}`,
        changeOrigin: true,
      },
      '/ws': {
        target: `ws://${apiHost}:${apiPort}`,
        ws: true,
      },
    },
  },
});