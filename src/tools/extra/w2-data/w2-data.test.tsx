/**
 * Tests for the wave-two data tools.
 *
 * These cover the pure helpers the tools are built on — the JSON transforms,
 * the type and schema inference, and the CSV maths.
 */
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ComponentType } from 'react'
import type { ToolComponentProps, ToolMeta } from '@/types/tool'
import {
  analyseDelimiters,
  buildPivot,
  computeColumnStats,
  isNumericText,
  makeUniqueHeaders,
  medianOf,
  parseCsv,
  toCsv,
  transposeTable,
} from './csv-utils'
import {
  collectKeys,
  flattenJson,
  formatFlatEntries,
  parseFlatEntries,
  parseJsonPath,
  parseJsonText,
  queryJsonPath,
  readKey,
  renameJsonKeys,
  sortJsonArray,
  unflattenJson,
} from './json-utils'
import { countMixedFields, inferFieldTypes, inferJsonSchema } from './json-schema'
import { w2DataTools } from './index'
import CsvTool from './csv-tools'
import DelimiterDetector from './delimiter-detector'
import JsonFlattenTool from './json-flatten'
import JsonInferenceTool from './json-inference'
import JsonTool from './json-tools'

/** Build the metadata a tool component expects. */
function meta(id: string, Component: ComponentType<ToolComponentProps>): ToolMeta {
  return {
    id,
    name: id,
    slug: id,
    description: 'test',
    categoryId: 'data',
    icon: 'Table',
    keywords: [],
    tags: [],
    aliases: [],
    featured: false,
    popular: false,
    status: 'live',
    processing: 'local',
    requires: [],
    load: async () => ({ default: Component }),
  }
}

const params = new URLSearchParams()

/** The text of the read-only output area of the last rendered tool. */
function outputText(): string {
  const area = document.querySelector('pre.output-area')
  return area?.textContent ?? ''
}

describe('JSON helpers', () => {
  it('parses valid JSON and reports a friendly error for invalid JSON', () => {
    const good = parseJsonText('{"a":1}')
    expect(good.error).toBeNull()
    expect(good.value).toEqual({ a: 1 })

    const bad = parseJsonText('{a:1}')
    expect(bad.error).toContain('not valid JSON')
  })

  it('reads nested values through dotted paths', () => {
    const document = { address: { city: 'Berlin' }, items: [{ name: 'first' }] }
    expect(readKey(document, 'address.city')).toBe('Berlin')
    expect(readKey(document, 'items.0.name')).toBe('first')
    expect(readKey(document, 'items.9.name')).toBeUndefined()
  })

  it('collects the union of keys across a list of records', () => {
    const keys = collectKeys([{ a: 1 }, { b: 2, a: 3 }])
    expect(keys).toEqual(['a', 'b'])
  })

  it('sorts a JSON array by a key and keeps missing values last', () => {
    const items = [
      { name: 'Charlie', score: 10 },
      { name: 'Alice', score: 30 },
      { name: 'Bob' },
    ]
    const sorted = sortJsonArray(items, {
      key: 'score',
      direction: 'asc',
      mode: 'number',
      nullsLast: true,
    })
    expect((sorted[0] as { name: string }).name).toBe('Charlie')
    expect((sorted[2] as { name: string }).name).toBe('Bob')
  })

  it('renames keys at every depth and counts the changes', () => {
    const outcome = renameJsonKeys(
      { user_id: 1, profile: { user_id: 2, tags: [{ user_id: 3 }] } },
      [{ from: 'user_id', to: 'userId' }],
    )
    expect(outcome.changed).toBe(3)
    expect(outcome.value).toEqual({
      userId: 1,
      profile: { userId: 2, tags: [{ userId: 3 }] },
    })
  })

  it('parses JSON paths and rejects malformed ones', () => {
    expect(parseJsonPath('$.a.b[0].c').error).toBeNull()
    expect(parseJsonPath('a.b').error).toContain('start with $')
    expect(parseJsonPath('$.a[').error).toContain('Missing "]"')
  })

  it('queries a document with wildcards and returns concrete paths', () => {
    const document = { items: [{ name: 'one' }, { name: 'two' }] }
    const matches = queryJsonPath(document, '$.items[*].name')
    expect(matches).toHaveLength(2)
    expect(matches[0].path).toBe('$.items[0].name')
    expect(matches[1].value).toBe('two')
  })

  it('flattens nested JSON and rebuilds it, restoring numeric keys as arrays', () => {
    const document = { user: { name: 'Ada', tags: ['a', 'b'] } }
    const entries = flattenJson(document, 'index')
    expect(entries.map((entry) => entry.path)).toEqual([
      'user.name',
      'user.tags.0',
      'user.tags.1',
    ])

    const rebuilt = unflattenJson(entries) as {
      user: { name: string; tags: string[] }
    }
    expect(rebuilt.user.tags).toEqual(['a', 'b'])
  })

  it('round-trips the flat text format', () => {
    const entries = [
      { path: 'a.b', value: 1 },
      { path: 'a.c', value: 'x' },
    ]
    const text = formatFlatEntries(entries)
    expect(parseFlatEntries(text)).toEqual(entries)
  })
})

describe('JSON type and schema inference', () => {
  it('reports the type of every field and flags mixed ones', () => {
    const reports = inferFieldTypes([
      { id: 1, name: 'Ada' },
      { id: '2', name: 'Grace', extra: null },
    ])
    const byPath = new Map(reports.map((report) => [report.path, report]))

    expect(byPath.get('id')?.types).toEqual(['number', 'string'])
    expect(byPath.get('id')?.mixed).toBe(true)
    expect(byPath.get('name')?.dominant).toBe('string')
    expect(countMixedFields(reports)).toBe(1)
  })

  it('infers a JSON Schema with properties and required fields', () => {
    const schema = inferJsonSchema([
      { id: 1, name: 'Ada' },
      { id: 2, name: 'Grace' },
    ])
    expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema')
    expect(schema.type).toBe('object')
    expect(schema.properties?.id?.type).toBe('number')
    expect(schema.required).toEqual(['id', 'name'])
  })

  it('keeps array nodes typed as arrays and describes their items', () => {
    const schema = inferJsonSchema({ tags: ['a', 'b'] })
    expect(schema.properties?.tags?.type).toBe('array')
    expect(schema.properties?.tags?.items?.type).toBe('string')
  })
})

describe('CSV helpers', () => {
  it('parses a CSV document into headers and rows', () => {
    const parsed = parseCsv('name,score\nAda,9\nGrace,10', ',')
    expect(parsed.headers).toEqual(['name', 'score'])
    expect(parsed.rows).toEqual([
      ['Ada', '9'],
      ['Grace', '10'],
    ])
  })

  it('makes duplicate headers unique', () => {
    expect(makeUniqueHeaders(['a', 'a', '', 'a'])).toEqual([
      'a',
      'a (2)',
      'Column 3',
      'a (3)',
    ])
  })

  it('detects the delimiter and the quote style of a document', () => {
    const report = analyseDelimiters('name;city\nAda;"Berlin, Germany"')
    expect(report.guess.delimiter).toBe(';')
    expect(report.quotes.character).toBe('"')
    expect(report.consistent).toBe(true)
  })

  it('computes statistics for every column', () => {
    const stats = computeColumnStats(
      ['name', 'score'],
      [
        ['Ada', '9'],
        ['Grace', '10'],
        ['Bob', ''],
      ],
    )
    expect(stats[0].unique).toBe(3)
    expect(stats[1].missing).toBe(1)
    expect(stats[1].numeric).toBe(true)
    expect(stats[1].mean).toBe(9.5)
    expect(stats[1].median).toBe(9.5)
  })

  it('recognises numeric text and computes a median', () => {
    expect(isNumericText('12.5')).toBe(true)
    expect(isNumericText('12abc')).toBe(false)
    expect(medianOf([3, 1, 2])).toBe(2)
    expect(medianOf([4, 1, 2, 3])).toBe(2.5)
  })

  it('builds a pivot table from a row field, a column field and a value', () => {
    const headers = ['region', 'quarter', 'amount']
    const rows = [
      ['North', 'Q1', '10'],
      ['North', 'Q2', '20'],
      ['South', 'Q1', '5'],
    ]
    const pivot = buildPivot(headers, rows, {
      rowField: 'region',
      columnField: 'quarter',
      valueField: 'amount',
      aggregate: 'sum',
    })
    expect(pivot.headers).toEqual(['region', 'Q1', 'Q2'])
    expect(pivot.rows).toEqual([
      ['North', '10', '20'],
      ['South', '5', ''],
    ])
    expect(pivot.cells).toBe(3)
  })

  it('transposes a table so rows become columns', () => {
    const transposed = transposeTable(['name', 'age'], [['Ada', '36'], ['Grace', '45']], true)
    expect(transposed.rows[0]).toEqual(['name', 'Ada', 'Grace'])
    expect(transposed.rows[1]).toEqual(['age', '36', '45'])
  })

  it('serialises a table back to CSV', () => {
    expect(toCsv(['a', 'b'], [['1', '2']])).toBe('a,b\r\n1,2\r\n')
    expect(toCsv(['a', 'b'], [['1', '2']], ';')).toBe('a;b\r\n1;2\r\n')
  })
})

describe('tool metadata', () => {
  it('exposes exactly ten tools, all with a data- slug', () => {
    expect(w2DataTools).toHaveLength(10)
    for (const tool of w2DataTools) {
      expect(tool.slug.startsWith('data-')).toBe(true)
      expect(tool.categoryId).toBe('data')
      expect(tool.featured).toBe(false)
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.description.length).toBeLessThanOrEqual(160)
    }
  })

  it('marks at most two tools as popular and keeps every slug unique', () => {
    expect(w2DataTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
    const slugs = w2DataTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })
})

describe('tool components', () => {
  it('renders the JSON array sorter with its controls', () => {
    render(
      <JsonTool tool={meta('data-json-array-sorter', JsonTool)} params={params} />,
    )
    expect(screen.getByLabelText('Sort key')).toBeInTheDocument()
    expect(screen.getByLabelText('Direction')).toBeInTheDocument()
    expect(screen.getByLabelText('Compare as')).toBeInTheDocument()
  })

  it('renders the JSON key renamer with a rule table', () => {
    render(<JsonTool tool={meta('data-json-key-renamer', JsonTool)} params={params} />)
    expect(screen.getByLabelText('Old key 1')).toBeInTheDocument()
    expect(screen.getByLabelText('New key 1')).toBeInTheDocument()
  })

  it('renders the JSON path query with a path input', () => {
    render(<JsonTool tool={meta('data-json-path-query', JsonTool)} params={params} />)
    expect(screen.getByLabelText('JSON path')).toBeInTheDocument()
  })

  it('renders the flatten tool with a direction selector', () => {
    render(<JsonFlattenTool tool={meta('data-json-flatten', JsonFlattenTool)} params={params} />)
    expect(screen.getByLabelText('Direction')).toBeInTheDocument()
  })

  it('renders the type inference tool with a sample area', () => {
    render(
      <JsonInferenceTool tool={meta('data-json-type-inference', JsonInferenceTool)} params={params} />,
    )
    expect(screen.getByLabelText('JSON sample')).toBeInTheDocument()
  })

  it('renders the schema inference tool with a title field', () => {
    render(
      <JsonInferenceTool
        tool={meta('data-json-schema-inference', JsonInferenceTool)}
        params={params}
      />,
    )
    expect(screen.getByLabelText('Schema title')).toBeInTheDocument()
  })

  it('renders the CSV statistics tool', () => {
    render(<CsvTool tool={meta('data-csv-column-statistics', CsvTool)} params={params} />)
    expect(screen.getByLabelText('CSV data')).toBeInTheDocument()
  })

  it('renders the pivot table tool with its axis selectors', () => {
    render(<CsvTool tool={meta('data-csv-pivot-table', CsvTool)} params={params} />)
    expect(screen.getByLabelText('Rows')).toBeInTheDocument()
    expect(screen.getByLabelText('Columns')).toBeInTheDocument()
    expect(screen.getByLabelText('Values')).toBeInTheDocument()
    expect(screen.getByLabelText('Aggregate')).toBeInTheDocument()
  })

  it('renders the transpose tool with its header toggle', () => {
    render(<CsvTool tool={meta('data-csv-transpose', CsvTool)} params={params} />)
    expect(screen.getByLabelText('First row is a header')).toBeInTheDocument()
  })

  it('renders the delimiter detector with a delimiter selector', () => {
    render(
      <DelimiterDetector tool={meta('data-delimiter-detector', DelimiterDetector)} params={params} />,
    )
    expect(screen.getByLabelText('Delimiter')).toBeInTheDocument()
    expect(screen.getByLabelText('Delimited text')).toBeInTheDocument()
  })

  it('sorts a pasted JSON array and shows the result', () => {
    render(<JsonTool tool={meta('data-json-array-sorter', JsonTool)} params={params} />)

    fireEvent.change(screen.getByLabelText('JSON array'), {
      target: { value: '[{"name":"Grace","score":10},{"name":"Ada","score":30}]' },
    })
    fireEvent.change(screen.getByLabelText('Sort key'), { target: { value: 'score' } })

    const output = outputText()
    expect(output).toContain('"name": "Grace"')
    expect(output.indexOf('"name": "Grace"')).toBeLessThan(output.indexOf('"name": "Ada"'))
  })

  it('renames a key in a pasted JSON document', () => {
    render(<JsonTool tool={meta('data-json-key-renamer', JsonTool)} params={params} />)

    fireEvent.change(screen.getByLabelText('JSON document'), {
      target: { value: '{"user_id":1}' },
    })
    fireEvent.change(screen.getByLabelText('Old key 1'), { target: { value: 'user_id' } })
    fireEvent.change(screen.getByLabelText('New key 1'), { target: { value: 'userId' } })

    expect(outputText()).toContain('"userId": 1')
  })

  it('queries a pasted JSON document with a path', () => {
    render(<JsonTool tool={meta('data-json-path-query', JsonTool)} params={params} />)

    fireEvent.change(screen.getByLabelText('JSON document'), {
      target: { value: '{"items":[{"name":"one"}]}' },
    })
    fireEvent.change(screen.getByLabelText('JSON path'), {
      target: { value: '$.items[*].name' },
    })

    // The concrete path of the single hit is reported, not just its value.
    expect(document.body.textContent ?? '').toContain('$.items[0].name')
  })

  it('flattens a pasted JSON document', () => {
    render(<JsonFlattenTool tool={meta('data-json-flatten', JsonFlattenTool)} params={params} />)

    fireEvent.change(screen.getByLabelText('Nested JSON'), {
      target: { value: '{"a":{"b":1}}' },
    })

    expect(outputText()).toContain('a.b')
  })

  it('infers a schema from a pasted JSON sample', () => {
    render(
      <JsonInferenceTool
        tool={meta('data-json-schema-inference', JsonInferenceTool)}
        params={params}
      />,
    )

    fireEvent.change(screen.getByLabelText('JSON sample'), {
      target: { value: '[{"id":1,"name":"Ada"}]' },
    })

    expect(outputText()).toContain('json-schema.org/draft/2020-12/schema')
  })

  it('computes statistics for a pasted CSV', () => {
    render(<CsvTool tool={meta('data-csv-column-statistics', CsvTool)} params={params} />)

    fireEvent.change(screen.getByLabelText('CSV data'), {
      target: { value: 'name,score\nAda,9\nGrace,10' },
    })

    expect(outputText()).toContain('9.5')
  })

  it('detects the delimiter of a pasted semicolon document', () => {
    render(
      <DelimiterDetector tool={meta('data-delimiter-detector', DelimiterDetector)} params={params} />,
    )

    fireEvent.change(screen.getByLabelText('Delimited text'), {
      target: { value: 'a;b;c\n1;2;3' },
    })

    const output = document.body.textContent ?? ''
    expect(output).toContain('Semicolon')
    // The detected delimiter is preselected in the delimiter picker.
    expect((screen.getByLabelText('Delimiter') as HTMLSelectElement).value).toBe(';')
  })

  it('transposes a pasted CSV', () => {
    render(<CsvTool tool={meta('data-csv-transpose', CsvTool)} params={params} />)

    fireEvent.change(screen.getByLabelText('CSV data'), {
      target: { value: 'name,age\nAda,36' },
    })

    // The original header labels become the first column of the result.
    const output = outputText()
    expect(output).toContain('name,Ada')
    expect(output).toContain('age,36')
  })
})
