import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { visualizer } from 'rollup-plugin-visualizer'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Bundle report on request only: ANALYZE=1 npm run build
    ...(process.env.ANALYZE
      ? [visualizer({ open: true, gzipSize: true, filename: 'stats.html' })]
      : []),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/react-dom') ||
            id.includes('node_modules/react-router-dom') ||
            /node_modules\/react\//.test(id)
          ) {
            return 'vendor'
          }
        },
      },
    },
  },
})
