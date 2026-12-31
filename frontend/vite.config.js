import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      // xfwd sends X-Forwarded-For, as nginx does: the backend refuses application tracking without it.
      '/api': { target: process.env.MANARAH_API_TARGET || 'http://localhost:8091', changeOrigin: true, xfwd: true },
    },
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          pdf: ['jspdf', 'html2canvas'],
          hls: ['hls.js'],
        },
      },
    },
  },
})
