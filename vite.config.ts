import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))

/**
 * The number of live tools, read from the generated catalogue seed.
 *
 * `npm run generate` rebuilds that seed from the registry, and the build
 * script runs it before Vite, so the number here always matches the
 * catalogue that ships in the same build.
 */
async function liveToolCount(): Promise<number> {
  const seedPath = path.join(root, 'convex', '_seed', 'catalogue.json')
  const seed = JSON.parse(await readFile(seedPath, 'utf8')) as { toolCount?: number }
  const count = Number(seed.toolCount)
  if (Number.isFinite(count) && count > 0) return count
  throw new Error(`The catalogue seed at ${seedPath} does not carry a tool count.`)
}

/**
 * Fills `%TOOL_COUNT%` in `index.html` with the real number of live tools.
 *
 * The static shell is what a crawler or a link preview sees, so it has to
 * state the same number the app itself does.
 */
function toolCountPlugin(): Plugin {
  return {
    name: 'openkit-tool-count',
    async transformIndexHtml(html) {
      const count = await liveToolCount()
      return html.replaceAll('%TOOL_COUNT%', String(count))
    },
  }
}

export default defineConfig({
  plugins: [react(), toolCountPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          pdf: ['pdf-lib'],
          data: ['papaparse'],
          zip: ['jszip'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // Scratch files written while building a tool are not part of the suite.
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/__tmp_*',
      '**/_verify*',
      '**/.verify*',
    ],
  },
})
