import { describe, expect, it } from 'vitest'
import {
  buildEntrants,
  drawWinners,
  formatCsv,
  formatResults,
  parseEntrants,
  remainingEntrants,
  type RaffleRandom,
} from './raffle'

/** A source of randomness that always picks the first entry. */
const first: RaffleRandom = { int: () => 0 }

describe('the raffle entrants', () => {
  it('splits names on new lines and commas', () => {
    expect(parseEntrants('Ada\nGrace, Alan')).toEqual(['Ada', 'Grace', 'Alan'])
  })

  it('drops the blank entries', () => {
    expect(parseEntrants('Ada\n\n  \nGrace')).toEqual(['Ada', 'Grace'])
  })

  it('gives every entrant a distinct id', () => {
    const entrants = buildEntrants(['Ada', 'Ada', 'Grace'])
    expect(new Set(entrants.map((entrant) => entrant.id)).size).toBe(3)
  })

  it('keeps a repeated name', () => {
    const entrants = buildEntrants(['Ada', 'Ada'])
    expect(entrants.map((entrant) => entrant.name)).toEqual(['Ada', 'Ada'])
  })

  it('uses the prefix in the id', () => {
    const entrants = buildEntrants(['Ada'], 'r')
    expect(entrants[0].id.startsWith('r')).toBe(true)
  })
})

describe('the raffle draw', () => {
  const pool = buildEntrants(['Ada', 'Grace', 'Alan'])

  it('draws the requested number of winners', () => {
    const { winners } = drawWinners(pool, 2, first, () => '2026-01-01T00:00:00.000Z')
    expect(winners).toHaveLength(2)
    expect(winners[0].name).toBe('Ada')
    expect(winners[1].name).toBe('Grace')
  })

  it('writes down the time each winner was drawn', () => {
    const { winners } = drawWinners(pool, 1, first, () => '2026-01-01T00:00:00.000Z')
    expect(winners[0].drawnAt).toBe('2026-01-01T00:00:00.000Z')
  })

  it('never draws the same person twice', () => {
    const { winners, remaining } = drawWinners(pool, 3, first, () => 'now')
    expect(new Set(winners.map((winner) => winner.id)).size).toBe(3)
    expect(remaining).toHaveLength(0)
  })

  it('draws no more than the pool holds', () => {
    const { winners } = drawWinners(pool, 10, first, () => 'now')
    expect(winners).toHaveLength(3)
  })

  it('draws nothing when the count is zero', () => {
    const { winners } = drawWinners(pool, 0, first, () => 'now')
    expect(winners).toHaveLength(0)
  })

  it('draws nothing from an empty pool', () => {
    const { winners } = drawWinners([], 3, first, () => 'now')
    expect(winners).toHaveLength(0)
  })

  it('leaves the pool alone when nothing is drawn', () => {
    const { remaining } = drawWinners(pool, 0, first, () => 'now')
    expect(remaining).toHaveLength(3)
  })
})

describe('the raffle results', () => {
  const pool = buildEntrants(['Ada', 'Grace'])
  const { winners } = drawWinners(pool, 1, first, () => '2026-01-01T00:00:00.000Z')

  it('leaves the drawn people out of the remaining list', () => {
    expect(remainingEntrants(pool, winners).map((entrant) => entrant.name)).toEqual(['Grace'])
  })

  it('writes the results out as a numbered list', () => {
    const text = formatResults(winners, 'The raffle')
    expect(text).toContain('The raffle')
    expect(text).toContain('1. Ada')
    expect(text).toContain('2026-01-01T00:00:00.000Z')
  })

  it('says when nothing has been drawn', () => {
    expect(formatResults([], '')).toContain('No winners')
  })

  it('writes the results out as CSV', () => {
    const csv = formatCsv(winners)
    expect(csv.split('\n')[0]).toBe('"position","name","drawn_at"')
    expect(csv.split('\n')[1]).toBe('"1","Ada","2026-01-01T00:00:00.000Z"')
  })

  it('escapes the quotes in a name', () => {
    const csv = formatCsv([{ id: 'a', name: 'Ada "Countess"', drawnAt: 'now' }])
    expect(csv).toContain('"Ada ""Countess"""')
  })

  it('writes a header even when there are no winners', () => {
    expect(formatCsv([])).toBe('"position","name","drawn_at"')
  })
})
