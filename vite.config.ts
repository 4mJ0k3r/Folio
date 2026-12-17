import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('./client', import.meta.url)),
  server: { host: '127.0.0.1', port: 3000, strictPort: true, proxy: { '/api': { target: 'http://127.0.0.1:3001', changeOrigin: false }, '/examples': { target: 'http://127.0.0.1:3001', changeOrigin: false } } },
  build: { outDir: fileURLToPath(new URL('./client-dist', import.meta.url)), emptyOutDir: true }
});
