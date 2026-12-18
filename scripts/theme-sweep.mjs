/**
 * One-off maintenance script: replace the hardcoded `bg-white` utility with the
 * theme-aware `bg-card` token, so surfaces follow the light/dark palette.
 *
 * The single exception is the HTML preview iframe in the CSV -> HTML tool,
 * where a white document backdrop is the honest representation of rendered HTML.
 */
import { readdir, readFile, writeFile, stat } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve('src')
const SKIP_LINES = [
  {
    file: path.join('src', 'tools', 'data', 'convert.tsx'),
    marker: 'HTML preview',
  },
]

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(full)
    else yield full
  }
}

let changed = 0
let remaining = 0

for await (const file of walk(ROOT)) {
  if (!/\.tsx?$/.test(file)) continue
  const source = await readFile(file, 'utf8')
  if (!source.includes('bg-white')) continue

  const lines = source.split('\n')
  const next = lines.map((line) => {
    const skip = SKIP_LINES.find(
      (rule) => path.resolve(rule.file) === path.resolve(file) && line.includes(rule.marker),
    )
    if (skip) {
      remaining += 1
      return line
    }
    return line.replaceAll('bg-white', 'bg-card')
  })

  await writeFile(file, next.join('\n'), 'utf8')
  changed += 1
}

console.log(`rewrote ${changed} files; kept ${remaining} intentional white surface(s)`)
