/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Backend na 8080 (sesja główna); sesje mogą nadpisać: VITE_API_TARGET=http://localhost:8083
const apiTarget = process.env.VITE_API_TARGET ?? 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  server: {
    // Przykłady kontraktu leżą poza frontendem: ../contracts/examples (src/contracts/examples.ts).
    fs: {
      allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../contracts', import.meta.url))],
    },
    proxy: {
      '/api': apiTarget,
      '/data': apiTarget,
      '/photos': apiTarget,
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
