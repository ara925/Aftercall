import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    global: 'globalThis',
    'process.env': {},
    'process.platform': '"browser"',
    'process.version': '"v20.0.0"'
  },
  resolve: {
    alias: {
      process: 'process/browser',
      buffer: 'buffer',
      util: 'util',
      events: 'events',
      'node:util': 'util',
      'node:buffer': 'buffer',
      'node:events': 'events',
      'node:stream': 'stream-browserify',
      'node:crypto': 'crypto-browserify',
      stream: 'stream-browserify'
    }
  },
  optimizeDeps: {
    include: ['buffer', 'process', 'util', 'events', 'stream-browserify', 'crypto-browserify', 'web-streams-polyfill'],
    exclude: ['fetch-blob', 'formdata-polyfill']
  },
  build: {
    rollupOptions: {
      external: ['node-fetch', 'fetch-blob']
    }
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false
      }
    }
  },
  ssr: {
    noExternal: ['lucide-react']
  }
})
