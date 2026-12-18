/**
 * Maintenance script: keep `src/tools/registry.ts` imports in sync with the
 * export name each category module actually publishes.
 *
 * Category modules are written independently, and a mismatch here breaks the
 * whole registry at import time, so this runs as part of the build.
 */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const REGISTRY = path.resolve('src/tools/registry.ts')
const CATEGORY_DIRS = [
  'images',
  'video',
  'audio',
  'pdf',
  'documents',
  'developer',
  'text',
  'data',
  'design',
  'productivity',
  'utilities',
  'converters',
  'security',
  'seo',
  'social',
  'business',
  'finance',
  'math',
  'education',
  'ai',
  'files',
  'web',
  'datetime',
  'generators',
]

let registry = await readFile(REGISTRY, 'utf8')
const problems = []

for (const dir of CATEGORY_DIRS) {
  const indexPath = path.resolve('src/tools', dir, 'index.ts')
  const source = await readFile(indexPath, 'utf8')
  const match = source.match(/export const ([A-Za-z0-9_]+)\s*:/)
  if (!match) {
    problems.push(`${dir}: no exported tools array found`)
    continue
  }
  const exportName = match[1]
  const importPattern = new RegExp(
    `import \\{ ([A-Za-z0-9_]+) \\} from '\\./${dir}'`,
  )
  const importMatch = registry.match(importPattern)
  if (!importMatch) {
    problems.push(`${dir}: no import found in registry`)
    continue
  }
  const current = importMatch[1]
  if (current === exportName) continue
  registry = registry.replace(importPattern, `import { ${exportName} } from './${dir}'`)
  registry = new RegExp(`\\b${current}\\b`, 'g').test(registry)
    ? registry.replace(new RegExp(`\\.\\.\\.${current}\\b`, 'g'), `...${exportName}`)
    : registry
  console.log(`registry: ./${dir} -> ${exportName} (was ${current})`)
}

await writeFile(REGISTRY, registry, 'utf8')

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log('registry imports match category exports')
