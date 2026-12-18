import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { compareNoteMethods, parseNotes } from './lib-teaching'
import { DataTable, Note, TextAreaField } from './ui'

const SAMPLE = `Cell structure
- Every cell has a membrane around the cytoplasm
- The nucleus holds the DNA and controls the cell
- Mitochondria release energy as ATP
Cell division
- Mitosis makes two identical daughter cells
- Meiosis makes four cells with half the chromosomes
- The cell cycle has interphase and the mitotic phase`

const METHOD_NOTES: Record<string, string> = {
  cornell:
    'A cue column turns headings into questions you can cover the notes with. Works best when you write the cues after the lesson, because they are the recall prompts.',
  outline:
    'The most flexible method for anything that argues a case. Nested levels mirror the shape of an essay, so it doubles as a writing plan.',
  mindmap:
    'The fastest method for seeing how ideas connect. Costly to draw by hand and hard to keep linear when you need to cite sources.',
}

/**
 * Note-taking method comparer.
 *
 * Takes the same notes and lays them out three ways — Cornell, outline and
 * mind map — so the differences in structure are visible side by side.
 */
export default function NoteMethodComparer({ tool }: ToolComponentProps) {
  const [text, setText] = useState(SAMPLE)
  const [centre, setCentre] = useState('Biology')

  const result = useMemo(() => {
    const notes = parseNotes(text)
    if (notes.blocks.length === 0 && notes.loose.length === 0) {
      return { ok: false as const, error: 'Paste some notes to compare the methods.' }
    }
    const methods = compareNoteMethods(text, centre.trim() || 'Topic')
    const words = methods.map((method) => method.words)
    const mostWords = Math.max(...words, 1)

    const lines = methods.map((method) => `${method.name.toUpperCase()}\n${method.text}`).join('\n\n')

    return {
      ok: true as const,
      error: null,
      notes,
      methods,
      mostWords,
      lines,
    }
  }, [text, centre])

  const reset = () => {
    setText(SAMPLE)
    setCentre('Biology')
  }

  if (!result.ok) {
    return (
      <ToolShell
        inputTitle="Notes"
        outputTitle={tool.name}
        inputAccent="yellow"
        outputAccent="mint"
        input={
          <>
            <p className="hint">Fix the highlighted input and the layouts will be rebuilt.</p>
            <Button onClick={reset}>Reset</Button>
          </>
        }
        output={<ErrorState message={result.error} />}
      />
    )
  }

  return (
    <ToolShell
      inputTitle="Notes"
      outputTitle={tool.name}
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Your notes"
            value={text}
            onChange={setText}
            rows={12}
            placeholder={'Cell structure\n- A membrane around the cytoplasm'}
            hint="A short line on its own is treated as a heading; the lines under it become bullets."
          />
          <div>
            <label className="label" htmlFor="notes-centre">
              Central topic
            </label>
            <input
              id="notes-centre"
              type="text"
              className="input"
              value={centre}
              onChange={(event) => setCentre(event.target.value)}
            />
            <p className="hint mt-1">Used as the centre of the mind map.</p>
          </div>
          <Button onClick={reset}>Reset</Button>
        </>
      }
      output={
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
          <StatRow>
            <StatBox label="Sections found" value={result.notes.blocks.length} tone="yellow" />
            <StatBox
              label="Bullets"
              value={result.notes.blocks.reduce((sum, block) => sum + block.bullets.length, 0)}
              tone="blue"
            />
            <StatBox
              label="Loose lines"
              value={result.notes.loose.length}
              tone="coral"
              hint="before any heading"
            />
            <StatBox label="Methods" value={3} tone="mint" />
          </StatRow>

          <Note tone="blue">
            All three layouts are built from the same text by rule — headings become sections and bullets become the
            detail underneath. Nothing is rewritten for you.
          </Note>

          {result.methods.map((method) => (
            <div key={method.id} className="min-w-0 border-2 border-ink bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold">{method.name}</h3>
                <span className="font-mono text-[12px] text-ink-600">
                  {method.sections} sections · {method.items} items · {method.words} words
                </span>
              </div>
              <pre className="output-area mt-2 max-h-[300px] overflow-auto whitespace-pre-wrap break-words text-[12px]">
                {method.text}
              </pre>
              <p className="mt-2 text-[13px] text-ink-700">{METHOD_NOTES[method.id]}</p>
            </div>
          ))}

          <div>
            <h3 className="font-display text-sm font-bold">Side by side</h3>
            <div className="mt-1">
              <DataTable
                head={['Method', 'Sections', 'Items', 'Depth', 'Words', 'Structure']}
                align={['left', 'right', 'right', 'right', 'right', 'left']}
                rows={result.methods.map((method) => [
                  method.name,
                  method.sections,
                  method.items,
                  method.depth,
                  method.words,
                  method.structure,
                ])}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.lines} label="Copy all three" size="sm" />
            <DownloadButton value={result.lines} filename="note-methods.txt" label="Download all three" size="sm" />
          </div>
        </div>
      }
    />
  )
}
