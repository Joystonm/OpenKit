import { useMemo, useState } from 'react'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadText } from '@/utils/download'
import {
  DEFAULT_ER_OPTIONS,
  layoutTables,
  parseCreateTables,
  renderErSvg,
  type ErModel,
  type ErOptions,
} from './lib/sql-erd'
import { Notice, ResetButton, ToolSelect } from './ui'

/**
 * Draw an entity-relationship diagram from SQL `CREATE TABLE` statements.
 *
 * The SQL is parsed in the browser and the diagram is drawn as SVG on a
 * canvas — no service is contacted and nothing is uploaded.
 */

const SAMPLE_SQL = `CREATE TABLE customers (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  name TEXT
);

CREATE TABLE orders (
  id BIGINT PRIMARY KEY,
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  total_cents INTEGER NOT NULL,
  placed_at TIMESTAMP
);

CREATE TABLE order_items (
  order_id BIGINT NOT NULL,
  sku VARCHAR(64) NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  PRIMARY KEY (order_id, sku),
  FOREIGN KEY (order_id) REFERENCES orders(id)
);`

const LAYOUT_OPTIONS = [
  { value: '1', label: '1 table per row' },
  { value: '2', label: '2 tables per row' },
  { value: '3', label: '3 tables per row' },
  { value: '4', label: '4 tables per row' },
]

/** Build a Mermaid `erDiagram` from the same model, as a second export. */
function toMermaid(model: ErModel): string {
  const lines = ['erDiagram']
  for (const table of model.tables) {
    lines.push(`  ${table.name} {`)
    for (const column of table.columns) {
      const key = column.primaryKey ? 'PK' : column.references ? 'FK' : ''
      lines.push(`    ${column.type.replace(/\(.*\)/, '')} ${column.name}${key ? ` ${key}` : ''}`)
    }
    lines.push('  }')
  }
  const known = new Set(model.tables.map((table) => table.name.toLowerCase()))
  for (const relation of model.relations) {
    if (!known.has(relation.toTable.toLowerCase())) continue
    lines.push(`  ${relation.toTable} ||--o{ ${relation.fromTable} : "${relation.fromColumn}"`)
  }
  return lines.join('\n')
}

export default function SqlToErdTool(_props: ToolComponentProps) {
  const [sql, setSql] = useState(SAMPLE_SQL)
  const [columnsPerRow, setColumnsPerRow] = useState('3')
  const [showTypes, setShowTypes] = useState(true)
  const [showRelations, setShowRelations] = useState(true)

  const options: ErOptions = useMemo(
    () => ({
      ...DEFAULT_ER_OPTIONS,
      columnsPerRow: Number(columnsPerRow),
      showTypes,
      showRelations,
    }),
    [columnsPerRow, showTypes, showRelations],
  )

  const model = useMemo(() => parseCreateTables(sql), [sql])
  const svg = useMemo(() => renderErSvg(model, options), [model, options])
  const layout = useMemo(() => layoutTables(model.tables, options), [model, options])

  const columnCount = model.tables.reduce((total, table) => total + table.columns.length, 0)

  return (
    <ToolShell
      inputTitle="SQL schema"
      outputTitle="Diagram"
      inputAccent="blue"
      outputAccent="yellow"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-3">
          <ToolSelect
            label="Layout"
            id="erd-layout"
            value={columnsPerRow}
            onChange={setColumnsPerRow}
            options={LAYOUT_OPTIONS}
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              className="h-4 w-4 accent-ink"
              checked={showTypes}
              onChange={(event) => setShowTypes(event.target.checked)}
            />
            Show column types
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              className="h-4 w-4 accent-ink"
              checked={showRelations}
              onChange={(event) => setShowRelations(event.target.checked)}
            />
            Show relationships
          </label>
        </div>
      }
      input={
        <>
          <ToolTextArea
            label="CREATE TABLE statements"
            id="erd-sql"
            value={sql}
            onChange={setSql}
            rows={16}
            placeholder="CREATE TABLE …"
          />
          <div className="flex flex-wrap gap-2">
            <ResetButton
              onClick={() => {
                setSql(SAMPLE_SQL)
                setColumnsPerRow('3')
                setShowTypes(true)
                setShowRelations(true)
              }}
            />
          </div>
          <p className="hint">
            Everything after <code>CREATE TABLE</code> is read for columns, keys and foreign
            keys. Other statements are ignored.
          </p>
          {model.warnings.length > 0 && (
            <div className="border-2 border-ink bg-accent-yellow/40 p-3">
              <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                Notes on what was read
              </p>
              <ul className="mt-1 list-disc pl-5 text-[13px] leading-relaxed">
                {model.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Tables" value={model.tables.length} tone="blue" />
            <StatBox label="Columns" value={columnCount} tone="yellow" />
            <StatBox label="Relationships" value={model.relations.length} tone="mint" />
            <StatBox label="Diagram" value={`${layout.width}×${layout.height}`} />
          </StatRow>

          {model.tables.length > 0 ? (
            <>
              <div className="overflow-auto border-2 border-ink bg-white p-2">
                <div
                  className="min-w-fit"
                  // The SVG is generated here from the parsed model, never from
                  // anything the user typed straight into the markup.
                  dangerouslySetInnerHTML={{ __html: svg }}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  onClick={() => downloadText(svg, 'database-diagram.svg', 'image/svg+xml')}
                >
                  Download SVG
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => downloadText(toMermaid(model), 'database-diagram.mmd')}
                >
                  Download Mermaid
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => void navigator.clipboard?.writeText(svg)}
                >
                  Copy SVG
                </Button>
              </div>
            </>
          ) : (
            <EmptyState
              title="Nothing to draw yet"
              description="Paste some CREATE TABLE statements and the diagram appears here."
            />
          )}

          <Notice tone="blue">
            The diagram is drawn from what the parser could read. A column type, index or
            constraint it does not understand is left off the picture — check the notes on the
            left if something is missing.
          </Notice>
        </>
      }
    />
  )
}
