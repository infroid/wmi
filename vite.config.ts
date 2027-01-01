import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative asset URLs work on both infroid.github.io/wmi and a custom domain.
  base: './',
  plugins: [react()],
  build: {
    outDir: 'web',
    emptyOutDir: true,
    rollupOptions: {
      // The website and the design studio are two pages of one build.
      input: ['index.html', 'studio.html'],
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
  server: {
    host: true,
    port: 5173,
  },
})
