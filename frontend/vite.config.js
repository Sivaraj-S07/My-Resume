import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { sep } from 'node:path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  build: {
    // No point shipping sourcemaps to production visitors — smaller deploy,
    // faster upload/serve.
    sourcemap: false,
    // Split big third-party libraries into their own long-term-cacheable
    // chunks instead of one giant bundle, so a change to app code doesn't
    // force visitors to re-download framer-motion/recharts-sized vendor code
    // they already have cached, and so the initial parse/eval cost is spread
    // across smaller files.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('react-router-dom') || id.includes(`${sep}react${sep}`) || id.includes(`${sep}react-dom${sep}`)) {
            return 'vendor-react'
          }
          if (id.includes('framer-motion')) return 'vendor-motion'
          if (id.includes('lucide-react')) return 'vendor-icons'
          return undefined
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
})
