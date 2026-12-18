import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { HTML_ELEMENTS, htmlCategories, findHtmlElement } from './data/html-elements'
import type { HtmlCategory } from './data/html-elements'
import { HTML_EXAMPLES } from './data/html-examples'
import { DetailRow, Field, SubHead } from './shared'

/* -------------------------------------------------------------------------- */
/*  Entry point                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The HTML element reference.
 */
export default function WebHtmlTagsTool({ tool }: ToolComponentProps) {
  if (tool.id !== 'web-html-tag-reference') {
    return (
      <EmptyState
        title="Unknown tool"
        description={`No HTML tool is registered under the id "${tool.id}".`}
      />
    )
  }
  return <HtmlTagReferenceTool />
}

/* -------------------------------------------------------------------------- */
/*  HTML Tag Reference                                                        */
/* -------------------------------------------------------------------------- */

type CategoryFilter = 'all' | HtmlCategory

function HtmlTagReferenceTool() {
  const baseId = useId()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<CategoryFilter>('all')
  const [selected, setSelected] = useState('div')

  const categories = useMemo(() => ['all' as const, ...htmlCategories()], [])

  const results = useMemo(() => {
    const wanted = search.trim().toLowerCase()
    return HTML_ELEMENTS.filter((element) => {
      if (category !== 'all' && element.category !== category) return false
      if (wanted === '') return true
      return (
        element.tag.includes(wanted) ||
        element.summary.toLowerCase().includes(wanted) ||
        element.use.toLowerCase().includes(wanted) ||
        element.attributes.some((attribute) => attribute.includes(wanted))
      )
    })
  }, [category, search])

  const element = useMemo(() => findHtmlElement(selected), [selected])
  const example = element ? HTML_EXAMPLES[element.tag] : undefined

  const voidCount = useMemo(() => HTML_ELEMENTS.filter((item) => item.void).length, [])

  return (
    <ToolShell
      inputTitle="Find an element"
      outputTitle="Reference"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <Field
            label="Search"
            htmlFor={baseId}
            hint="Match a tag name, a description, an attribute or a use."
          >
            <input
              id={baseId}
              className="input"
              value={search}
              placeholder="video, dialog, alt…"
              onChange={(e) => setSearch(e.target.value)}
            />
          </Field>

          <Field label="Category" htmlFor={`${baseId}-category`}>
            <select
              id={`${baseId}-category`}
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value as CategoryFilter)}
            >
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item === 'all' ? 'All categories' : item}
                </option>
              ))}
            </select>
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearch('')
                setCategory('all')
                setSelected('div')
              }}
            >
              Reset
            </Button>
          </div>

          <div>
            <SubHead>
              {results.length} element{results.length === 1 ? '' : 's'}
            </SubHead>
            {results.length === 0 ? (
              <p className="hint mt-2">Nothing matches that search.</p>
            ) : (
              <ul className="mt-2 flex max-h-[420px] flex-col gap-1 overflow-auto">
                {results.map((item) => (
                  <li key={item.tag}>
                    <button
                      type="button"
                      onClick={() => setSelected(item.tag)}
                      aria-pressed={selected === item.tag}
                      className={
                        selected === item.tag
                          ? 'flex w-full items-baseline gap-2 border-2 border-ink bg-accent-yellow px-2 py-1.5 text-left'
                          : 'flex w-full items-baseline gap-2 border-2 border-ink-200 px-2 py-1.5 text-left hover:bg-accent-yellow/30'
                      }
                    >
                      <span className="font-mono text-[13px] font-bold">&lt;{item.tag}&gt;</span>
                      <span className="truncate text-xs text-ink-600">{item.summary}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {!element ? (
            <EmptyState
              title="Nothing selected"
              description="Pick an element from the list to see what it does."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Element" value={`<${element.tag}>`} tone="yellow" />
                <StatBox label="Category" value={element.category} tone="blue" />
                <StatBox
                  label="Void element"
                  value={element.void ? 'Yes' : 'No'}
                  tone={element.void ? 'coral' : 'mint'}
                  hint={element.void ? 'no closing tag' : 'needs a closing tag'}
                />
                <StatBox label="In the reference" value={HTML_ELEMENTS.length} tone="neutral" hint={`${voidCount} are void`} />
              </StatRow>

              <div>
                <SubHead>What it does</SubHead>
                <p className="mt-2 text-sm leading-relaxed">{element.summary}</p>
              </div>

              <div>
                <SubHead>Details</SubHead>
                <div className="mt-2">
                  <DetailRow label="Implicit role" value={element.role} mono />
                  <DetailRow label="Content model" value={element.content} />
                  <DetailRow label="Typical use" value={element.use} />
                </div>
              </div>

              <div>
                <SubHead>Attributes</SubHead>
                {element.attributes.length === 0 ? (
                  <p className="hint mt-2">This element has no attributes of its own — it only takes the global ones.</p>
                ) : (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {element.attributes.map((attribute) => (
                      <li key={attribute}>
                        <span className="chip chip-ink font-mono">{attribute}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {example && (
                <div>
                  <SubHead>Example</SubHead>
                  <pre className="output-area mt-2 overflow-auto whitespace-pre-wrap break-words">
                    {example}
                  </pre>
                </div>
              )}

              <ToolOutput
                value={example ?? ''}
                emptyMessage="An example appears here once an element is selected."
                downloadName={`${element.tag}-example.html`}
                mime="text/html;charset=utf-8"
              />
            </>
          )}
        </div>
      }
    />
  )
}
