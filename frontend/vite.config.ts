import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  server: {
    fs: { allow: ['.', '../backend/data/abbreviations.json'] },
    proxy: Object.fromEntries(
      ['/v1', '/docs', '/openapi.json', '/healthz'].map((path) => [path, loadEnv(mode, '.', '').SCAMRELAY_API_TARGET || process.env.SCAMRELAY_API_TARGET || 'http://127.0.0.1:8000']),
    ),
  },
}));
