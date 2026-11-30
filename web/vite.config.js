import { env } from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiTarget = env.API_PROXY_TARGET || 'http://localhost:3000'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/auth': { target: apiTarget, changeOrigin: true },
      '/project': { target: apiTarget, changeOrigin: true },
      '/user': { target: apiTarget, changeOrigin: true },
    },
  },
})
