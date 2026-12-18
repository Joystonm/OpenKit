import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'

type DiffLine = { type: 'same' | 'added' | 'removed'; text: string; aIndex?: number; bIndex?: number }

/**
 * A line-based diff using the classic longest-common-subsequence approach.
 * The table is capped so very large inputs stay responsive.
 */
export function diffLines(a: string[], b: string[]): DiffLine[] {
  const n = a.length
  const m = b.length
  const MAX = 1500

  if (n > MAX || m > MAX) {
    // Fall back to a simple set difference for very large inputs.
    const bSet = new Set(b)
    const aSet = new Set(a)
    const result: DiffLine[] = []
    a.forEach((text, i) => {
      if (!bSet.has(text)) result.push({ type: 'removed', text, aIndex: i })
    })
    b.forEach((text, i) => {
      if (!aSet.has(text)) result.push({ type: 'added', text, bIndex: i })
    })
    return result
  }

  // lcs[i][j] = length of the longest common subsequence of a[i:] and b[j:]
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }

  const result: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      result.push({ type: 'same', text: a[i], aIndex: i, bIndex: j })
      i++
      j++
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      result.push({ type: 'removed', text: a[i], aIndex: i })
      i++
    } else {
      result.push({ type: 'added', text: b[j], bIndex: j })
      j++
    }
  }
  while (i < n) {
    result.push({ type: 'removed', text: a[i], aIndex: i })
    i++
  }
  while (j < m) {
    result.push({ type: 'added', text: b[j], bIndex: j })
    j++
  }
  return result
}

export default function TextDiffTool() {
  const [original, setOriginal] = useState('')
  const [changed, setChanged] = useState('')

  const lines = useMemo(
    () => diffLines(original.split('\n'), changed.split('\n')),
    [original, changed],
  )

  const stats = useMemo(() => {
    let added = 0
    let removed = 0
    for (const line of lines) {
      if (line.type === 'added') added++
      else if (line.type === 'removed') removed++
    }
    return { added, removed }
  }, [lines])

  const summary = useMemo(
    () =>
      [
        `Lines only in original: ${stats.removed}`,
        `Lines only in changed: ${stats.added}`,
        '',
        ...lines.map((line) =>
          line.type === 'added' ? `+ ${line.text}` : line.type === 'removed' ? `- ${line.text}` : `  ${line.text}`,
        ),
      ].join('\n'),
    [lines, stats],
  )

  return (
    <ToolShell
      inputTitle="Compare two versions"
      outputTitle="Differences"
      input={
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            <div>
              <label className="label" htmlFor="diff-original">
                Original
              </label>
              <textarea
                id="diff-original"
                className="textarea font-mono text-[13px]"
                rows={12}
                value={original}
                onChange={(e) => setOriginal(e.target.value)}
                spellCheck={false}
              />
            </div>
            <div>
              <label className="label" htmlFor="diff-changed">
                Changed
              </label>
              <textarea
                id="diff-changed"
                className="textarea font-mono text-[13px]"
                rows={12}
                value={changed}
                onChange={(e) => setChanged(e.target.value)}
                spellCheck={false}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => { setOriginal(''); setChanged('') }}>
              Clear
            </Button>
            <Button
              onClick={() => {
                const a = original.split('\n')
                const b = changed.split('\n')
                setOriginal(b.join('\n'))
                setChanged(a.join('\n'))
              }}
            >
              Swap sides
            </Button>
          </div>
        </>
      }
      output={
        <>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="chip chip-coral">− {stats.removed} removed</span>
            <span className="chip chip-mint">+ {stats.added} added</span>
          </div>
          <div className="max-h-[520px] overflow-auto border-2 border-ink bg-card">
            {lines.length === 0 ? (
              <p className="p-4 text-sm text-ink-400">Enter text on both sides to compare.</p>
            ) : (
              <pre className="font-mono text-[13px] leading-relaxed">
                {lines.map((line, index) => (
                  <div
                    key={index}
                    className={
                      line.type === 'added'
                        ? 'bg-accent-mint/50 px-2'
                        : line.type === 'removed'
                          ? 'bg-accent-coral/40 px-2'
                          : 'px-2 text-ink-400'
                    }
                  >
                    <span className="select-none opacity-60">
                      {line.type === 'added' ? '+' : line.type === 'removed' ? '−' : ' '}{' '}
                    </span>
                    {line.text || ' '}
                  </div>
                ))}
              </pre>
            )}
          </div>
          <ToolOutput value={summary} downloadName="diff.txt" emptyMessage="" />
        </>
      }
    />
  )
}
