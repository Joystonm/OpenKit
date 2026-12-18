import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ER_OPTIONS,
  layoutTables,
  parseCreateTables,
  renderErSvg,
} from './sql-erd'

const SAMPLE = `
-- A small shop schema
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  display_name TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id BIGINT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  total_cents INTEGER NOT NULL,
  placed_on DATE
);

CREATE TABLE order_items (
  order_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  PRIMARY KEY (order_id, product_id),
  FOREIGN KEY (order_id) REFERENCES orders(id)
);
`

describe('parseCreateTables', () => {
  it('finds every table', () => {
    const model = parseCreateTables(SAMPLE)

    expect(model.tables.map((table) => table.name)).toEqual([
      'users',
      'orders',
      'order_items',
    ])
  })

  it('reads the columns and their types', () => {
    const model = parseCreateTables(SAMPLE)
    const users = model.tables[0]

    expect(users.columns).toHaveLength(4)
    expect(users.columns[0]).toMatchObject({ name: 'id', type: 'SERIAL', primaryKey: true })
    expect(users.columns[1]).toMatchObject({ name: 'email', type: 'VARCHAR(255)', notNull: true })
    expect(users.columns[1].unique).toBe(true)
  })

  it('marks an inline foreign key', () => {
    const model = parseCreateTables(SAMPLE)
    const userId = model.tables[1].columns.find((column) => column.name === 'user_id')

    expect(userId?.references).toEqual({ table: 'users', column: 'id' })
  })

  it('reads a table-level foreign key', () => {
    const model = parseCreateTables(SAMPLE)
    const relation = model.relations.find(
      (item) => item.fromTable === 'order_items' && item.fromColumn === 'order_id',
    )

    expect(relation).toEqual({
      fromTable: 'order_items',
      fromColumn: 'order_id',
      toTable: 'orders',
      toColumn: 'id',
    })
  })

  it('reads a composite primary key', () => {
    const model = parseCreateTables(SAMPLE)
    const items = model.tables[2]

    expect(items.primaryKey).toEqual(['order_id', 'product_id'])
    expect(items.columns.find((column) => column.name === 'order_id')?.primaryKey).toBe(true)
  })

  it('ignores comments', () => {
    const model = parseCreateTables(`
      -- CREATE TABLE ignored (id INT);
      /* CREATE TABLE also_ignored (id INT); */
      CREATE TABLE real (id INT);
    `)

    expect(model.tables.map((table) => table.name)).toEqual(['real'])
  })

  it('handles quoted identifiers with spaces', () => {
    const model = parseCreateTables('CREATE TABLE "order history" (id INT);')

    expect(model.tables[0].name).toBe('order history')
  })

  it('keeps the schema of a qualified table', () => {
    const model = parseCreateTables('CREATE TABLE public.users (id INT);')

    expect(model.tables[0].schema).toBe('public')
    expect(model.tables[0].name).toBe('users')
  })

  it('reports a warning when there is no create table statement', () => {
    const model = parseCreateTables('SELECT 1;')

    expect(model.tables).toHaveLength(0)
    expect(model.warnings.length).toBeGreaterThan(0)
  })
})

describe('layoutTables', () => {
  it('places the tables in a grid', () => {
    const model = parseCreateTables(SAMPLE)
    const layout = layoutTables(model.tables, { ...DEFAULT_ER_OPTIONS, columnsPerRow: 2 })

    expect(layout.boxes).toHaveLength(3)
    expect(layout.boxes[0].x).toBeLessThan(layout.boxes[1].x)
    expect(layout.boxes[0].y).toBe(layout.boxes[1].y)
    // The third table wraps onto a second row.
    expect(layout.boxes[2].y).toBeGreaterThan(layout.boxes[0].y)
    expect(layout.boxes[2].x).toBe(layout.boxes[0].x)
  })

  it('gives every box the same width', () => {
    const model = parseCreateTables(SAMPLE)
    const layout = layoutTables(model.tables, DEFAULT_ER_OPTIONS)

    expect(new Set(layout.boxes.map((box) => box.width)).size).toBe(1)
  })
})

describe('renderErSvg', () => {
  it('produces an svg document with one group per table', () => {
    const model = parseCreateTables(SAMPLE)
    const svg = renderErSvg(model, DEFAULT_ER_OPTIONS)

    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg.endsWith('</svg>')).toBe(true)
    expect(svg).toContain('users')
    expect(svg).toContain('orders')
  })

  it('draws an edge for every relationship', () => {
    const model = parseCreateTables(SAMPLE)
    const svg = renderErSvg(model, DEFAULT_ER_OPTIONS)

    expect(svg.match(/<line/g) ?? []).toHaveLength(model.relations.length)
  })

  it('draws no edges when relationships are switched off', () => {
    const model = parseCreateTables(SAMPLE)
    const svg = renderErSvg(model, { ...DEFAULT_ER_OPTIONS, showRelations: false })

    expect(svg.match(/<line/g) ?? []).toHaveLength(0)
  })

  it('escapes characters that would break the xml', () => {
    const model = parseCreateTables('CREATE TABLE "a<b" (id INT);')
    const svg = renderErSvg(model, DEFAULT_ER_OPTIONS)

    expect(svg).toContain('a&lt;b')
    expect(svg).not.toContain('"a<b"')
  })
})
