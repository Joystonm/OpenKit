import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { splitLines, splitWords } from '@/utils/text'

/**
 * Line and list oriented text operations. Several catalogue entries share
 * this component because the interaction is identical — only the transform
 * differs.
 */
export default function LineToolsTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [numeric, setNumeric] = useState(false)

  const lines = useMemo(() => splitLines(text), [text])

  const key = useMemo(
    () => (s: string) => (caseSensitive ? s : s.toLowerCase()),
    [caseSensitive],
  )

  const output = useMemo(() => {
    switch (tool.id) {
      case 'remove-duplicate-lines': {
        const seen = new Set<string>()
        const kept: string[] = []
        for (const line of lines) {
          const k = key(line.trim())
          if (!seen.has(k)) {
            seen.add(k)
            kept.push(line)
          }
        }
        return kept.join('\n')
      }

      case 'sort-lines': {
        const copy = [...lines]
        copy.sort((a, b) => {
          if (numeric) {
            const na = Number(a.trim())
            const nb = Number(b.trim())
            const diff = (Number.isNaN(na) ? 0 : na) - (Number.isNaN(nb) ? 0 : nb)
            if (diff !== 0) return sortDirection === 'asc' ? diff : -diff
          }
          return sortDirection === 'asc'
            ? key(a).localeCompare(key(b), undefined, { numeric: true })
            : key(b).localeCompare(key(a), undefined, { numeric: true })
        })
        return copy.join('\n')
      }

      case 'sort-words': {
        const words = splitWords(text)
        words.sort((a, b) =>
          sortDirection === 'asc'
            ? key(a).localeCompare(key(b), undefined, { numeric: true })
            : key(b).localeCompare(key(a), undefined, { numeric: true }),
        )
        return words.join(' ')
      }

      case 'reverse-lines':
        return [...lines].reverse().join('\n')

      case 'remove-empty-lines':
        return lines.filter((line) => line.trim() !== '').join('\n')

      case 'trim-lines':
        return lines.map((line) => line.trim()).join('\n')

      case 'number-lines':
        return lines.map((line, i) => `${i + 1}. ${line}`).join('\n')

      case 'reverse-text-lines':
        return [...lines].reverse().join('\n')

      case 'list-comparator': {
        const listA = lines
          .slice(0, Math.floor(lines.length / 2))
          .map((l) => l.trim())
          .filter(Boolean)
        const listB = lines
          .slice(Math.floor(lines.length / 2))
          .map((l) => l.trim())
          .filter(Boolean)
        const setA = new Set(listA.map(key))
        const setB = new Set(listB.map(key))
        const onlyA = listA.filter((l) => !setB.has(key(l)))
        const onlyB = listB.filter((l) => !setA.has(key(l)))
        const common = listA.filter((l) => setB.has(key(l)))
        return [
          `Only in list A (${onlyA.length}):`,
          ...onlyA,
          '',
          `Only in list B (${onlyB.length}):`,
          ...onlyB,
          '',
          `In both lists (${common.length}):`,
          ...common,
        ].join('\n')
      }

      case 'shuffle-lines': {
        // Fisher–Yates with a deterministic-free shuffle.
        const copy = [...lines]
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[copy[i], copy[j]] = [copy[j], copy[i]]
        }
        return copy.join('\n')
      }

      default:
        return text
    }
  }, [tool.id, lines, text, sortDirection, caseSensitive, numeric, key])

  const showSortControls =
    tool.id === 'sort-lines' || tool.id === 'sort-words'

  return (
    <ToolShell
      inputTitle="Input"
      outputTitle="Result"
      input={
        <>
          <ToolTextArea
            value={text}
            onChange={setText}
            placeholder="One item per line…"
            rows={12}
          />
          {showSortControls && (
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="label" htmlFor="sort-dir">
                  Direction
                </label>
                <select
                  id="sort-dir"
                  className="select"
                  value={sortDirection}
                  onChange={(e) => setSortDirection(e.target.value as 'asc' | 'desc')}
                >
                  <option value="asc">Ascending (A→Z)</option>
                  <option value="desc">Descending (Z→A)</option>
                </select>
              </div>
              {tool.id === 'sort-lines' && (
                <label className="flex items-center gap-2 pt-5 text-sm">
                  <input
                    type="checkbox"
                    checked={numeric}
                    onChange={(e) => setNumeric(e.target.checked)}
                    className="h-4 w-4 accent-ink"
                  />
                  Numeric
                </label>
              )}
              <label className="flex items-center gap-2 pt-5 text-sm">
                <input
                  type="checkbox"
                  checked={caseSensitive}
                  onChange={(e) => setCaseSensitive(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Case sensitive
              </label>
            </div>
          )}
          {tool.id === 'list-comparator' && (
            <p className="hint">
              Put the first list in the top half of the input and the second list in the bottom
              half. Blank lines are ignored.
            </p>
          )}
          <Button variant="primary" onClick={() => setText('')}>
            Clear
          </Button>
        </>
      }
      output={
        <ToolOutput
          value={output}
          downloadName="result.txt"
          emptyMessage="Result appears here."
        />
      }
    />
  )
}
