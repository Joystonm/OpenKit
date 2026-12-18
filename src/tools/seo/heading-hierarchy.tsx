import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { Field, ProblemRow, SubHead } from './shared'

/**
 * Heading hierarchy checker.
 *
 * Parses HTML headings and Markdown ATX headings, then reports the outline:
 * skipped levels, empty headings, multiple or missing H1s, and levels that
 * jump out of order. Each check is marked PASS or WARN with an explanation.
 */

interface Heading {
  level: number
  text: string
  index: number
}

interface Finding {
  id: number
  tone: 'ok' | 'warn'
  message: string
}

const HTML_HEADING = /<h([1-6])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi
const MD_HEADING = /^[ \t]{0,3}(#{1,6})[ \t]+(.*)$/gm

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/<[^>]+>/g, '')
    .trim()
}

function parseHeadings(source: string): Heading[] {
  const found: Heading[] = []

  HTML_HEADING.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = HTML_HEADING.exec(source)) !== null) {
    found.push({
      level: Number(match[1]),
      text: decodeEntities(match[3] ?? ''),
      index: match.index,
    })
  }

  MD_HEADING.lastIndex = 0
  while ((match = MD_HEADING.exec(source)) !== null) {
    found.push({
      level: match[1].length,
      text: (match[2] ?? '').trim(),
      index: match.index,
    })
  }

  // The same heading can match both patterns when Markdown sits inside HTML,
  // so drop duplicates that point at the same position.
  found.sort((a, b) => a.index - b.index)
  const deduped: Heading[] = []
  for (const heading of found) {
    const previous = deduped[deduped.length - 1]
    if (previous && previous.index === heading.index && previous.level === heading.level) continue
    deduped.push(heading)
  }
  return deduped
}

export default function HeadingHierarchyTool(_props: ToolComponentProps) {
  const id = useId()
  const [text, setText] = useState('')

  const headings = useMemo(() => parseHeadings(text), [text])

  const counts = useMemo(() => {
    const result = [0, 0, 0, 0, 0, 0, 0]
    for (const heading of headings) result[heading.level] += 1
    return result
  }, [headings])

  const findings = useMemo<Finding[]>(() => {
    const out: Finding[] = []
    let id = 0
    const push = (tone: 'ok' | 'warn', message: string) => out.push({ id: id++, tone, message })

    if (headings.length === 0) {
      push('warn', 'No headings found — add HTML headings or Markdown # headings to check the outline.')
      return out
    }

    const h1Count = counts[1]
    if (h1Count === 0) {
      push('warn', 'Missing H1 — the page should have exactly one top-level H1 heading.')
    } else if (h1Count > 1) {
      push('warn', `Multiple H1 headings (${h1Count}) — use a single H1 for the page title.`)
    } else {
      push('ok', 'Exactly one H1 heading found.')
    }

    const empty = headings.filter((h) => h.text.length === 0)
    if (empty.length > 0) {
      push(
        'warn',
        `${empty.length} empty heading${empty.length === 1 ? '' : 's'} — give every heading some text.`,
      )
    } else {
      push('ok', 'No empty headings.')
    }

    let skipped = 0
    for (let i = 1; i < headings.length; i += 1) {
      const previous = headings[i - 1]
      const current = headings[i]
      if (current.level > previous.level + 1) {
        skipped += 1
      }
    }
    if (skipped > 0) {
      push(
        'warn',
        `${skipped} heading level jump${skipped === 1 ? '' : 's'} — levels should not skip (e.g. H2 straight to H4).`,
      )
    } else {
      push('ok', 'Heading levels never skip a level.')
    }

    // Out of order: a deeper heading sits between a shallower heading and its
    // own shallower sibling (e.g. H1, H3, H2 — the H2 should come before the H3).
    let reversed = 0
    for (let i = 2; i < headings.length; i += 1) {
      const a = headings[i - 2]
      const b = headings[i - 1]
      const c = headings[i]
      if (b.level > c.level && c.level > a.level) {
        reversed += 1
      }
    }
    if (reversed > 0) {
      push(
        'warn',
        `${reversed} heading${reversed === 1 ? '' : 's'} appear out of order — a shallower heading came after a deeper one.`,
      )
    } else {
      push('ok', 'Headings are in a sensible order.')
    }

    if (headings[0].level !== 1) {
      push('warn', `The first heading is H${headings[0].level} — the outline normally starts at H1.`)
    } else {
      push('ok', 'The document outline starts at H1.')
    }

    return out
  }, [headings, counts])

  const tree = useMemo(() => {
    const lines: string[] = []
    const stack: number[] = []
    for (const heading of headings) {
      while (stack.length > 0 && stack[stack.length - 1] >= heading.level) {
        stack.pop()
      }
      const indent = '  '.repeat(stack.length)
      lines.push(`${indent}H${heading.level}: ${heading.text || '(empty)'}`)
      stack.push(heading.level)
    }
    return lines
  }, [headings])

  const report = useMemo(
    () =>
      [
        'HEADING HIERARCHY REPORT',
        '',
        `Headings found: ${headings.length}`,
        `H1: ${counts[1]}  H2: ${counts[2]}  H3: ${counts[3]}  H4: ${counts[4]}  H5: ${counts[5]}  H6: ${counts[6]}`,
        '',
        'OUTLINE',
        ...tree.map((line) => `  ${line}`),
        '',
        'CHECKS',
        ...findings.map((f) => `${f.tone === 'ok' ? 'PASS' : 'WARN'} — ${f.message}`),
      ].join('\n'),
    [headings.length, counts, tree, findings],
  )

  return (
    <ToolShell
      inputTitle="HTML or Markdown"
      outputTitle="Outline report"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Page content"
            htmlFor={`${id}-content`}
            hint="Paste HTML or Markdown. Headings are detected in either format."
          >
            <ToolTextArea
              id={`${id}-content`}
              value={text}
              onChange={setText}
              placeholder={'Paste HTML or Markdown…\n\n<h1>Page title</h1>\n<h2>Section</h2>\n## Or Markdown headings'}
              rows={14}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setText('')}>
              Clear
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Headings" value={headings.length} tone="yellow" />
            <StatBox label="H1" value={counts[1]} tone="blue" />
            <StatBox label="H2" value={counts[2]} tone="coral" />
            <StatBox label="H3" value={counts[3]} tone="mint" />
          </StatRow>

          <StatRow>
            <StatBox label="H4" value={counts[4]} />
            <StatBox label="H5" value={counts[5]} />
            <StatBox label="H6" value={counts[6]} />
            <StatBox
              label="Issues"
              value={findings.filter((f) => f.tone === 'warn').length}
              tone="coral"
            />
          </StatRow>

          <SubHead>Heading tree</SubHead>
          {headings.length === 0 ? (
            <p className="text-sm text-ink-400">No headings found yet.</p>
          ) : (
            <div className="max-h-[280px] overflow-auto border-2 border-ink bg-paper p-3">
              <ul className="flex flex-col gap-1 font-mono text-[13px]">
                {headings.map((heading, index) => (
                  <li key={`${heading.index}-${index}`} className="break-words">
                    <span className="font-display font-bold">H{heading.level}</span>
                    <span className="mx-1.5 text-ink-400">›</span>
                    <span>{heading.text || '(empty heading)'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <SubHead>Checks</SubHead>
          <ul className="flex flex-col gap-1.5">
            {findings.map((finding) => (
              <ProblemRow key={finding.id} tone={finding.tone}>
                {finding.message}
              </ProblemRow>
            ))}
          </ul>

          <CopyButton value={report} label="Copy report" size="sm" disabled={headings.length === 0} />
        </>
      }
    />
  )
}
