import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: { output: { manualChunks: { 'sample-fixtures': ['./src/fixtureRegistry.ts'] } } },
  },
});
