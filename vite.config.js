import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, run `vercel dev` from the repo root: it serves /api and proxies everything else here.
export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
});
