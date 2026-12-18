/**
 * The mechanics behind the Raffle Picker.
 *
 * The draw uses the browser's own cryptographic randomness, and every winner
 * is written down with the time it was drawn so a draw can be audited after
 * the fact.
 */

/** One person in the draw. */
export interface Entrant {
  /** A stable identifier, used as a React key. */
  id: string
  name: string
}

/** One drawn winner. */
export interface Winner {
  id: string
  name: string
  /** The ISO time the winner was drawn. */
  drawnAt: string
}

/** Split a block of text into entrant names. */
export function parseEntrants(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

/**
 * Turn names into entrants with stable ids.
 *
 * The same name may appear more than once — some raffles allow one entry per
 * person, others ask for a name plus a ticket number. Duplicates are kept.
 */
export function buildEntrants(names: string[], prefix = 'e'): Entrant[] {
  const counts = new Map<string, number>()
  return names.map((name) => {
    const seen = counts.get(name) ?? 0
    counts.set(name, seen + 1)
    return { id: `${prefix}${seen}-${name}`, name }
  })
}

/** A source of randomness with the API this tool needs. */
export interface RaffleRandom {
  int(max: number): number
}

/**
 * Draw `count` winners from the pool.
 *
 * Winners are removed from the pool as they are drawn, so nobody is picked
 * twice in one draw — whether or not the tool is set to remember them.
 */
export function drawWinners(
  pool: Entrant[],
  count: number,
  random: RaffleRandom,
  now: () => string,
): { winners: Winner[]; remaining: Entrant[] } {
  if (count <= 0 || pool.length === 0) {
    return { winners: [], remaining: pool }
  }

  const remaining = pool.slice()
  const winners: Winner[] = []
  const take = Math.min(count, remaining.length)

  for (let index = 0; index < take; index += 1) {
    const position = random.int(remaining.length)
    const [picked] = remaining.splice(position, 1)
    if (!picked) break
    winners.push({ id: picked.id, name: picked.name, drawnAt: now() })
  }

  return { winners, remaining }
}

/** The entrants that have not been drawn yet. */
export function remainingEntrants(pool: Entrant[], drawn: Winner[]): Entrant[] {
  const drawnIds = new Set(drawn.map((winner) => winner.id))
  return pool.filter((entrant) => !drawnIds.has(entrant.id))
}

/** Format a draw as plain text. */
export function formatResults(winners: Winner[], title: string): string {
  const lines: string[] = []
  if (title.trim()) lines.push(title.trim())
  lines.push('')
  if (winners.length === 0) {
    lines.push('No winners have been drawn yet.')
    return lines.join('\n')
  }
  winners.forEach((winner, index) => {
    lines.push(`${index + 1}. ${winner.name} — ${winner.drawnAt}`)
  })
  return lines.join('\n')
}

/** Format a draw as CSV. */
export function formatCsv(winners: Winner[]): string {
  const rows = [['position', 'name', 'drawn_at']]
  winners.forEach((winner, index) => {
    rows.push([String(index + 1), winner.name, winner.drawnAt])
  })
  return rows
    .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
    .join('\n')
}
