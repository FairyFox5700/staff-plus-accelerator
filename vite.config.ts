import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  base: '/staff-plus-accelerator/',
  plugins: [react()],
  test: {
    // Each jsdom test file starts its own worker. Spawning one per file on a small or busy machine
    // starves the workers and produces timeouts that are not real failures, so cap concurrency and
    // allow for slow starts.
    maxWorkers: 2,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
})
