import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.WEB_PORT ?? 4593),
    proxy: { '/api': `http://localhost:${process.env.PORT ?? 4513}` },
  },
});
