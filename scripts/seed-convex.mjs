/**
 * Pushes the tool catalogue into a Convex deployment.
 *
 * Usage:
 *   CONVEX_URL="https://your-deployment.convex.cloud" \
 *   CONVEX_SEED_KEY="the-deployment-seed-key" \
 *   node scripts/seed-convex.mjs
 *
 * Both values may instead live in `.env.local`, which is git-ignored: `npx
 * convex dev` writes the deployment URL there, so on a machine that has run it
 * the seed needs nothing but the key. The environment wins over the file.
 *
 * The catalogue is generated first (`npm run generate`), so the database and
 * the code always describe the same set of tools.
 *
 * The seed key is checked inside the deployment against `CONVEX_SEED_KEY`, so
 * the key never has to be trusted on this side — a wrong key simply refuses
 * to write anything.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const seedPath = path.join(root, 'convex', '_seed', 'catalogue.json')

/**
 * Reads a `.env`-style file into a plain object.
 *
 * Only the shape the Convex CLI writes is supported: `KEY=value` lines, `#`
 * comments, and an optional trailing comment. A missing file is not an error
 * — the environment may still carry everything the seed needs.
 */
async function readEnvFile(filePath) {
  let contents
  try {
    contents = await readFile(filePath, 'utf8')
  } catch {
    return {}
  }

  const values = {}
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const separator = trimmed.indexOf('=')
    if (separator === -1) continue

    const name = trimmed.slice(0, separator).trim()
    let value = trimmed.slice(separator + 1).trim()

    // A trailing `# comment` is not part of the value.
    const comment = value.indexOf(' #')
    if (comment !== -1) value = value.slice(0, comment).trim()

    // Strip a matching pair of quotes.
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1)
    }

    values[name] = value
  }
  return values
}

const localEnv = await readEnvFile(path.join(root, '.env.local'))

const CONVEX_URL = (
  process.env.CONVEX_URL ??
  localEnv.CONVEX_URL ??
  localEnv.VITE_CONVEX_URL ??
  ''
)
  .trim()
  .replace(/\/+$/, '')
const SEED_KEY = (process.env.CONVEX_SEED_KEY ?? localEnv.CONVEX_SEED_KEY ?? '').trim()

if (!CONVEX_URL) {
  console.error(
    'CONVEX_URL is not set. Run `npx convex dev` once to write the deployment URL into .env.local, or set it in the environment.',
  )
  process.exit(1)
}

if (!SEED_KEY) {
  console.error(
    'CONVEX_SEED_KEY is not set. It must match the CONVEX_SEED_KEY environment variable on the deployment.',
  )
  process.exit(1)
}

const seed = JSON.parse(await readFile(seedPath, 'utf8'))

/** Call a Convex function over the documented HTTP contract. */
async function call(path, args) {
  const response = await fetch(`${CONVEX_URL}/api/mutation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path, args, format: 'json' }),
  })

  const text = await response.text()
  let payload = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }

  if (!response.ok || payload?.status === 'error') {
    throw new Error(
      payload?.errorMessage ?? `Request failed (${response.status}) for ${path}`,
    )
  }

  return payload?.value
}

/**
 * Push the rows in batches.
 *
 * A single request carrying every row would grow without limit, so the rows go
 * up in batches instead. The deployment matches rows on their id, so a batch
 * that is retried simply updates the same rows again.
 */
async function push(path, key, rows, batchSize) {
  let written = 0
  for (let index = 0; index < rows.length; index += batchSize) {
    const batch = rows.slice(index, index + batchSize)
    const result = await call(path, { seedKey: SEED_KEY, [key]: batch })
    written += result?.written ?? batch.length
  }
  return written
}

console.log(
  `Seeding ${seed.tools.length} tools and ${seed.categories.length} categories into ${CONVEX_URL}…`,
)

const toolCount = await push('catalogue:replaceTools', 'tools', seed.tools, 100)
const categoryCount = await push(
  'catalogue:replaceCategories',
  'categories',
  seed.categories,
  100,
)

const pruned = await call('catalogue:pruneTools', {
  seedKey: SEED_KEY,
  keepToolIds: seed.tools.map((tool) => tool.toolId),
})

console.log(
  `Done. ${toolCount} tools and ${categoryCount} categories are in the catalogue; ${pruned?.removed ?? 0} stale rows removed.`,
)
