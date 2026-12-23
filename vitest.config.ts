import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { slices } from './vite-slices.ts'

export default defineConfig({
  plugins: [react(), slices()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: true,
    // the data tests parse megabytes: on a busy machine 5 s is not a verdict
    testTimeout: 30_000,
    // agent worktrees carry full repo copies — never run their tests here
    exclude: ['**/node_modules/**', '**/.claude/worktrees/**'],
  },
  resolve: {
    alias: { '@': '/src' },
  },
})
