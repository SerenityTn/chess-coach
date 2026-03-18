import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
  optimizeDeps: {
    // Prevent Vite from pre-bundling stockfish; it must be served as-is for
    // the Worker to receive a usable script URL via ?url import.
    exclude: ['stockfish'],
  },
  assetsInclude: ['**/*.wasm'],
});
