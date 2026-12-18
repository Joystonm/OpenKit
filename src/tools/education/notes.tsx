import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { organiseNotes, structureLecture } from './notes-utils'
import type { NoteItem } from './notes-utils'
import { SubHead, TextAreaField } from './ui'

const SAMPLE_NOTES = `# Cell Biology
- The cell membrane is made of phospholipids
- Mitochondria produce ATP
# Organelles
1. Nucleus holds the DNA
2. Ribosomes build proteins
Important: every cell has a membrane. #biology #exam`

const SAMPLE_TRANSCRIPT = `Today in this lecture we are going to cover the basics of photosynthesis. Photosynthesis is the process by which plants convert light energy into chemical energy. The main pigment involved is chlorophyll, which absorbs light mainly in the blue and red parts of the spectrum. For example, a leaf under a green light reflects green, which is why it looks green to us. Remember that the light-dependent reactions happen in the thylakoid membranes. The overall reaction is 6CO2 plus 6H2O plus light gives glucose plus 6O2. Why does the rate of photosynthesis drop at very high light intensity? To sum up, photosynthesis stores energy in the form of glucose.`

export default function EducationNotesTool({ tool }: ToolComponentProps) {
  if (tool.id === 'lecture-notes-structurer') {
    return <LectureNotesStructurer />
  }
  return <NotesOrganizer />
}

function NotesOrganizer() {
  const [text, setText] = useState(SAMPLE_NOTES)

  const result = useMemo(() => organiseNotes(text), [text])

  const markdown = useMemo(() => {
    const lines: string[] = []
    if (result.lead.length > 0) {
      lines.push('## Unfiled')
      for (const item of result.lead) lines.push(`- ${item.text}`)
      lines.push('')
    }
    for (const section of result.sections) {
      lines.push(`${'#'.repeat(Math.min(section.level, 6))} ${section.heading}`)
      for (const item of section.items) {
        lines.push(item.kind === 'number' ? `1. ${item.text}` : `- ${item.text}`)
      }
      lines.push('')
    }
    if (result.keyPoints.length > 0) {
      lines.push('## Key points')
      for (const point of result.keyPoints) lines.push(`- ${point}`)
      lines.push('')
    }
    if (result.tags.length > 0) {
      lines.push('## Tags')
      lines.push(result.tags.map((tag) => `#${tag.tag}`).join(' '))
      lines.push('')
    }
    return lines.join('\n').trim()
  }, [result])

  const totalItems = result.lead.length + result.sections.reduce((sum, section) => sum + section.items.length, 0)

  return (
    <ToolShell
      inputTitle="Your notes"
      outputTitle="Organised outline"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <TextAreaField
            label="Paste your notes"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="# Heading&#10;- a bullet&#10;1. a numbered item&#10;#tag"
            hint="Markdown headings, bullets, numbered lists, hashtags and lines that read like titles are all detected."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setText(SAMPLE_NOTES)}>
              Load example
            </Button>
            <Button variant="ghost" onClick={() => setText('')}>
              Clear
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Sections" value={String(result.sections.length)} tone="blue" />
            <StatBox label="Items" value={String(totalItems)} tone="yellow" />
            <StatBox label="Key points" value={String(result.keyPoints.length)} tone="coral" />
            <StatBox label="Words" value={String(result.stats.words)} tone="mint" />
          </StatRow>

          {result.sections.length === 0 && totalItems === 0 ? (
            <p className="hint">Paste some notes on the left to build an outline.</p>
          ) : (
            <>
              {result.lead.length > 0 && (
                <section className="space-y-2">
                  <SubHead>Before the first heading</SubHead>
                  {result.lead.map((item, index) => (
                    <ItemLine key={`lead-${index}`} item={item} />
                  ))}
                </section>
              )}

              {result.sections.map((section, index) => (
                <section key={`${section.heading}-${index}`} className="space-y-2">
                  <SubHead>
                    <span className={section.level === 1 ? 'text-ink' : ''}>{section.heading}</span>
                  </SubHead>
                  {section.items.length === 0 ? (
                    <p className="hint">No items under this heading yet.</p>
                  ) : (
                    section.items.map((item, itemIndex) => (
                      <ItemLine key={`item-${index}-${itemIndex}`} item={item} />
                    ))
                  )}
                </section>
              ))}

              {result.keyPoints.length > 0 && (
                <div className="border-2 border-ink bg-accent-coral/40 p-4">
                  <SubHead>Key points flagged</SubHead>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {result.keyPoints.map((point, index) => (
                      <li key={`point-${index}`}>{point}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="border-2 border-ink bg-card p-4">
                  <SubHead>Tags you wrote</SubHead>
                  {result.tags.length === 0 ? (
                    <p className="hint mt-2">No hashtags found. Add #like-this to a line to tag it.</p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {result.tags.map((tag) => (
                        <span key={tag.tag} className="chip chip-yellow">
                          #{tag.tag} · {tag.count}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="border-2 border-ink bg-card p-4">
                  <SubHead>Suggested tags</SubHead>
                  {result.suggestedTags.length === 0 ? (
                    <p className="hint mt-2">Repeat a term a few times to see it suggested here.</p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {result.suggestedTags.map((tag) => (
                        <span key={tag.tag} className="chip chip-mint">
                          #{tag.tag} · {tag.count}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={markdown} label="Copy outline" size="sm" />
                <DownloadButton
                  value={markdown}
                  filename="notes.md"
                  mime="text/markdown;charset=utf-8"
                  label="Download .md"
                  size="sm"
                />
              </div>
            </>
          )}
        </>
      }
    />
  )
}

function ItemLine({ item }: { item: NoteItem }) {
  if (item.kind === 'paragraph') {
    return <p className="text-sm leading-relaxed">{item.text}</p>
  }
  return (
    <div className="flex items-start gap-2 text-sm">
      <span className="mt-0.5 inline-block border-2 border-ink bg-accent-yellow px-1.5 py-0.5 font-mono text-[10px] font-bold">
        {item.kind === 'number' ? '1.' : '•'}
      </span>
      <span>{item.text}</span>
    </div>
  )
}

function LectureNotesStructurer() {
  const [text, setText] = useState(SAMPLE_TRANSCRIPT)

  const result = useMemo(() => structureLecture(text), [text])

  const markdown = useMemo(() => {
    const lines: string[] = []
    const push = (title: string, entries: string[]) => {
      if (entries.length === 0) return
      lines.push(`## ${title}`)
      for (const entry of entries) lines.push(`- ${entry}`)
      lines.push('')
    }
    push('Overview', result.overview)
    push('Key concepts', result.keyConcepts)
    push('Definitions', result.definitions)
    push('Examples', result.examples)
    push('Questions to review', result.questions)
    push('Summary', result.summary)
    return lines.join('\n').trim()
  }, [result])

  const groups: { title: string; entries: string[] }[] = [
    { title: 'Overview', entries: result.overview },
    { title: 'Key concepts', entries: result.keyConcepts },
    { title: 'Definitions', entries: result.definitions },
    { title: 'Examples', entries: result.examples },
    { title: 'Questions to review', entries: result.questions },
    { title: 'Summary', entries: result.summary },
  ]

  return (
    <ToolShell
      inputTitle="Lecture transcript"
      outputTitle="Structured notes"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <TextAreaField
            label="Paste the transcript"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste what the lecturer said, sentence by sentence."
            hint="Sentences are grouped by the cues they contain — definitions, examples, questions and so on."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setText(SAMPLE_TRANSCRIPT)}>
              Load example
            </Button>
            <Button variant="ghost" onClick={() => setText('')}>
              Clear
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Sentences" value={String(result.stats.sentences)} tone="yellow" />
            <StatBox label="Paragraphs" value={String(result.stats.paragraphs)} tone="blue" />
            <StatBox label="Questions" value={String(result.questions.length)} tone="coral" />
            <StatBox label="Words" value={String(result.stats.words)} tone="mint" />
          </StatRow>

          {result.stats.sentences === 0 ? (
            <p className="hint">Paste a transcript on the left to structure it.</p>
          ) : (
            <>
              {groups.map((group) =>
                group.entries.length === 0 ? null : (
                  <section key={group.title} className="space-y-2">
                    <SubHead>
                      {group.title} ({group.entries.length})
                    </SubHead>
                    {group.entries.map((entry, index) => (
                      <div
                        key={`${group.title}-${index}`}
                        className="border-2 border-ink bg-card px-3 py-2 text-sm leading-relaxed"
                      >
                        {entry}
                      </div>
                    ))}
                  </section>
                ),
              )}

              <p className="hint">
                Grouping is based on wording, so check the sections and move anything that landed in the wrong place.
              </p>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={markdown} label="Copy notes" size="sm" />
                <DownloadButton
                  value={markdown}
                  filename="lecture-notes.md"
                  mime="text/markdown;charset=utf-8"
                  label="Download .md"
                  size="sm"
                />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
