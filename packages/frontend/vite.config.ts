import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    exclude: ['node_modules', 'dist'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/test/**', 'src/main.tsx'],
    },
  },
  plugins: [react()],
  // In production the app is served from /app/ on the combined site
  base: process.env.NODE_ENV === 'production' ? '/app/' : '/',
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
