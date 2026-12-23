import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { slices } from './vite-slices.ts'

// Served from the root of https://ancient-rome.pages.dev (scripts/publish.sh).
export default defineConfig({
  plugins: [react(), tailwindcss(), slices()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
