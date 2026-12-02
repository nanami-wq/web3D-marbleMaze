import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { open: false, port: 5189, strictPort: true },
  build: { target: 'es2020', outDir: 'dist' },
});
