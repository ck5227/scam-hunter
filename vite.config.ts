import { defineConfig } from 'vite';

// 相對路徑：GitHub Pages 的子路徑下也能直接運作。
export default defineConfig({
  base: './',
  build: { target: 'es2020' },
  server: { port: 5173 },
});
