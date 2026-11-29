import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    fs: { allow: ['.', '../backend/data/abbreviations.json'] },
    proxy: Object.fromEntries(
      ['/v1', '/docs', '/openapi.json', '/healthz'].map((path) => [path, 'http://127.0.0.1:8000']),
    ),
  },
});
