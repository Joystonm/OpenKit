import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  formatCss,
  formatHtml,
  formatJs,
  formatSql,
  formatSqlQuery,
  formatXml,
  minifyCss,
  minifyJs,
} from './lib/formatters'
import {
  ESCAPE_FORMATS,
  escapeText,
  unescapeText,
  type EscapeFormat,
} from './lib/encoding'
import { ChipRow, ResetButton, ToolError, ToolSelect } from './ui'

/**
 * Markup and code tools: HTML, XML, CSS, JavaScript and SQL formatters and
 * minifiers, plus the string escaping utilities.
 */

const INDENT_OPTIONS = [
  { value: '2', label: '2 spaces' },
  { value: '4', label: '4 spaces' },
  { value: 'tab', label: 'Tab' },
]

/** Run a formatter and capture its failure instead of crashing the page. */
function safe<T>(run: () => T): { value: T | null; error: string | null } {
  try {
    return { value: run(), error: null }
  } catch (error) {
    return {
      value: null,
      error: error instanceof Error ? error.message : 'The input could not be processed.',
    }
  }
}

function indentSize(value: string): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 2
}

export default function DeveloperMarkupTool({ tool }: ToolComponentProps) {
  const [source, setSource] = useState('')
  const [indent, setIndent] = useState('2')
  const [escapeFormat, setEscapeFormat] = useState<EscapeFormat>('json')
  const [escapeMode, setEscapeMode] = useState<'escape' | 'unescape'>('escape')

  const size = indentSize(indent)

  const css = useMemo(() => safe(() => formatCss(source, size)), [source, size])
  const cssMin = useMemo(() => safe(() => minifyCss(source)), [source])
  const js = useMemo(() => safe(() => formatJs(source, size)), [source, size])
  const jsMin = useMemo(() => safe(() => minifyJs(source)), [source])
  const sql = useMemo(() => safe(() => formatSql(source, size)), [source, size])
  const sqlQuery = useMemo(() => safe(() => formatSqlQuery(source, size)), [source, size])
  const html = useMemo(() => safe(() => formatHtml(source, size)), [source, size])
  const xml = useMemo(() => safe(() => formatXml(source, size)), [source, size])

  const escaped = useMemo(() => safe(() => escapeText(source, escapeFormat)), [source, escapeFormat])
  const unescaped = useMemo(() => safe(() => unescapeText(source, escapeFormat)), [source, escapeFormat])

  const reset = () => setSource('')

  switch (tool.id) {
    case 'html-formatter':
      return (
        <ToolShell
          inputTitle="HTML"
          outputTitle="Formatted"
          input={
            <>
              <ToolTextArea
                label="HTML to format"
                id="html-formatter-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder="<main><h1>Hello</h1><p>World</p></main>"
                hint="The document is parsed with the browser's own HTML parser and re-printed with one element per line."
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[9rem] flex-1">
                  <ToolSelect
                    label="Indentation"
                    id="html-formatter-indent"
                    value={indent}
                    onChange={setIndent}
                    options={INDENT_OPTIONS}
                  />
                </div>
                <ResetButton onClick={reset} />
              </div>
            </>
          }
          output={
            <>
              {html.error && <ToolError message={html.error} />}
              {!html.error && (
                <ToolOutput
                  value={html.value ?? ''}
                  downloadName="formatted.html"
                  mime="text/html;charset=utf-8"
                  emptyMessage="Paste HTML on the left to format it."
                />
              )}
            </>
          }
        />
      )

    case 'xml-formatter':
      return (
        <ToolShell
          inputTitle="XML"
          outputTitle="Formatted"
          input={
            <>
              <ToolTextArea
                label="XML to format"
                id="xml-formatter-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder="<root><item id='1'>Text</item></root>"
                hint="The XML must be well formed; anything else is reported as a parse error."
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[9rem] flex-1">
                  <ToolSelect
                    label="Indentation"
                    id="xml-formatter-indent"
                    value={indent}
                    onChange={setIndent}
                    options={INDENT_OPTIONS}
                  />
                </div>
                <ResetButton onClick={reset} />
              </div>
            </>
          }
          output={
            <>
              {xml.error && <ToolError title="Invalid XML" message={xml.error} />}
              {!xml.error && (
                <ToolOutput
                  value={xml.value ?? ''}
                  downloadName="formatted.xml"
                  mime="application/xml;charset=utf-8"
                  emptyMessage="Paste XML on the left to format it."
                />
              )}
            </>
          }
        />
      )

    case 'css-formatter':
      return (
        <ToolShell
          inputTitle="CSS"
          outputTitle="Formatted"
          input={
            <>
              <ToolTextArea
                label="CSS to format"
                id="css-formatter-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder="body{color:red;background:blue}"
                hint="Rules are broken onto separate lines and declarations are aligned inside their block."
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[9rem] flex-1">
                  <ToolSelect
                    label="Indentation"
                    id="css-formatter-indent"
                    value={indent}
                    onChange={setIndent}
                    options={INDENT_OPTIONS}
                  />
                </div>
                <ResetButton onClick={reset} />
              </div>
            </>
          }
          output={
            <>
              {css.error && <ToolError message={css.error} />}
              {!css.error && (
                <ToolOutput
                  value={css.value ?? ''}
                  downloadName="formatted.css"
                  mime="text/css;charset=utf-8"
                  emptyMessage="Paste CSS on the left to format it."
                />
              )}
            </>
          }
        />
      )

    case 'css-minifier': {
      const saved = source.length - (cssMin.value?.length ?? 0)
      return (
        <ToolShell
          inputTitle="CSS"
          outputTitle="Minified"
          input={
            <>
              <ToolTextArea
                label="CSS to minify"
                id="css-minifier-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder="body { color: red; background: blue; }"
                hint="Comments and unnecessary whitespace are removed."
              />
              <ResetButton onClick={reset} />
            </>
          }
          output={
            <>
              {cssMin.error && <ToolError message={cssMin.error} />}
              {!cssMin.error && (
                <>
                  <StatRow>
                    <StatBox label="Before" value={`${source.length} chars`} tone="blue" />
                    <StatBox label="After" value={`${cssMin.value?.length ?? 0} chars`} tone="mint" />
                    <StatBox
                      label="Saved"
                      value={saved > 0 ? `${saved} chars` : '0 chars'}
                      tone="yellow"
                    />
                  </StatRow>
                  <ToolOutput
                    value={cssMin.value ?? ''}
                    downloadName="minified.css"
                    mime="text/css;charset=utf-8"
                    emptyMessage="Paste CSS on the left to minify it."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'javascript-formatter':
      return (
        <ToolShell
          inputTitle="JavaScript"
          outputTitle="Formatted"
          input={
            <>
              <ToolTextArea
                label="JavaScript to format"
                id="javascript-formatter-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder="function hi(name){if(name){return 'hi '+name}return 'hello'}"
                hint="Indentation, spacing and line breaks are tidied up. The code is not changed."
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[9rem] flex-1">
                  <ToolSelect
                    label="Indentation"
                    id="javascript-formatter-indent"
                    value={indent}
                    onChange={setIndent}
                    options={INDENT_OPTIONS}
                  />
                </div>
                <ResetButton onClick={reset} />
              </div>
            </>
          }
          output={
            <>
              {js.error && <ToolError message={js.error} />}
              {!js.error && (
                <ToolOutput
                  value={js.value ?? ''}
                  downloadName="formatted.js"
                  mime="text/javascript;charset=utf-8"
                  emptyMessage="Paste JavaScript on the left to format it."
                />
              )}
            </>
          }
        />
      )

    case 'javascript-minifier': {
      const saved = source.length - (jsMin.value?.length ?? 0)
      return (
        <ToolShell
          inputTitle="JavaScript"
          outputTitle="Minified"
          input={
            <>
              <ToolTextArea
                label="JavaScript to minify"
                id="javascript-minifier-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder="const greet = (name) => { return `hi ${name}` }"
                hint="Comments and redundant whitespace are removed. String contents are preserved exactly."
              />
              <ResetButton onClick={reset} />
            </>
          }
          output={
            <>
              {jsMin.error && <ToolError message={jsMin.error} />}
              {!jsMin.error && (
                <>
                  <StatRow>
                    <StatBox label="Before" value={`${source.length} chars`} tone="blue" />
                    <StatBox label="After" value={`${jsMin.value?.length ?? 0} chars`} tone="mint" />
                    <StatBox
                      label="Saved"
                      value={saved > 0 ? `${saved} chars` : '0 chars'}
                      tone="yellow"
                    />
                  </StatRow>
                  <ToolOutput
                    value={jsMin.value ?? ''}
                    downloadName="minified.js"
                    mime="text/javascript;charset=utf-8"
                    emptyMessage="Paste JavaScript on the left to minify it."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'sql-formatter':
      return (
        <ToolShell
          inputTitle="SQL"
          outputTitle="Formatted"
          input={
            <>
              <ToolTextArea
                label="SQL to format"
                id="sql-formatter-input"
                value={source}
                onChange={setSource}
                rows={14}
                placeholder="select id,name from users where active=1 order by name"
                hint="Major clauses are placed on their own lines and indented beneath the statement."
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[9rem] flex-1">
                  <ToolSelect
                    label="Indentation"
                    id="sql-formatter-indent"
                    value={indent}
                    onChange={setIndent}
                    options={INDENT_OPTIONS}
                  />
                </div>
                <ResetButton onClick={reset} />
              </div>
            </>
          }
          output={
            <>
              {sql.error && <ToolError message={sql.error} />}
              {!sql.error && (
                <ToolOutput
                  value={sql.value ?? ''}
                  downloadName="formatted.sql"
                  mime="application/sql;charset=utf-8"
                  emptyMessage="Paste SQL on the left to format it."
                />
              )}
            </>
          }
        />
      )

    case 'sql-query-formatter': {
      const breakdown = sqlQuery.value?.breakdown ?? []
      return (
        <ToolShell
          inputTitle="Query"
          outputTitle="Formatted and explained"
          input={
            <>
              <ToolTextArea
                label="SQL query"
                id="sql-query-formatter-input"
                value={source}
                onChange={setSource}
                rows={12}
                placeholder="SELECT id, name FROM users JOIN orders ON users.id = orders.user_id WHERE active = 1"
                hint="The query is formatted and then broken down clause by clause."
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[9rem] flex-1">
                  <ToolSelect
                    label="Indentation"
                    id="sql-query-formatter-indent"
                    value={indent}
                    onChange={setIndent}
                    options={INDENT_OPTIONS}
                  />
                </div>
                <ResetButton onClick={reset} />
              </div>
            </>
          }
          output={
            <>
              {sqlQuery.error && <ToolError message={sqlQuery.error} />}
              {!sqlQuery.error && (
                <>
                  <StatRow>
                    <StatBox label="Clauses" value={breakdown.length} tone="blue" />
                    <StatBox label="Length" value={`${source.length} chars`} tone="yellow" />
                  </StatRow>
                  <ToolOutput
                    value={sqlQuery.value?.formatted ?? ''}
                    downloadName="query.sql"
                    mime="application/sql;charset=utf-8"
                    emptyMessage="Paste a query on the left to format and explain it."
                  />
                  {breakdown.length > 0 && (
                    <Panel title="Clause breakdown">
                      <ul className="flex flex-col gap-2 text-sm">
                        {breakdown.map((item, index) => (
                          <li key={`${item.clause}-${index}`} className="flex flex-col">
                            <span className="font-display text-xs font-bold uppercase tracking-wide text-ink-600">
                              {item.clause}
                            </span>
                            <span className="font-mono text-[13px] break-words">{item.detail}</span>
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  )}
                </>
              )}
            </>
          }
        />
      )
    }

    case 'string-escape-tool': {
      const current = escapeMode === 'escape' ? escaped : unescaped
      return (
        <ToolShell
          inputTitle="Text"
          outputTitle={escapeMode === 'escape' ? 'Escaped' : 'Unescaped'}
          input={
            <>
              <ToolTextArea
                label={escapeMode === 'escape' ? 'Text to escape' : 'Escaped text'}
                id="string-escape-input"
                value={source}
                onChange={setSource}
                rows={10}
                placeholder={'He said "hello"\nAnd left.'}
                hint={
                  escapeMode === 'escape'
                    ? 'The text is escaped so it can be pasted straight into the target format.'
                    : 'The escape sequences in the text are turned back into plain characters.'
                }
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[12rem] flex-1">
                  <ToolSelect
                    label="Format"
                    id="string-escape-format"
                    value={escapeFormat}
                    onChange={(value) => setEscapeFormat(value as EscapeFormat)}
                    options={ESCAPE_FORMATS.map((item) => ({
                      value: item.id,
                      label: item.label,
                    }))}
                  />
                </div>
                <ChipRow
                  options={[
                    { value: 'escape', label: 'Escape' },
                    { value: 'unescape', label: 'Unescape' },
                  ]}
                  value={escapeMode}
                  onChange={(value) => setEscapeMode(value === 'unescape' ? 'unescape' : 'escape')}
                />
                <ResetButton onClick={reset} />
              </div>
              <p className="hint">
                {ESCAPE_FORMATS.find((item) => item.id === escapeFormat)?.description}
              </p>
            </>
          }
          output={
            <>
              {current.error && <ToolError message={current.error} />}
              {!current.error && (
                <ToolOutput
                  value={current.value ?? ''}
                  downloadName="escaped.txt"
                  mime="text/plain;charset=utf-8"
                  emptyMessage="Paste text on the left to see the result."
                />
              )}
            </>
          }
        />
      )
    }

    default:
      return (
        <ToolShell
          input={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
          output={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
        />
      )
  }
}
