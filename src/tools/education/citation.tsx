import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Field, SelectField, SubHead, TextAreaField } from './ui'
import {
  CITATION_STYLES,
  formatCitation,
  parseAuthors,
  type SourceData,
  type SourceType,
  type StyleId,
} from './citation-format'

const SOURCE_TYPES: { value: SourceType; label: string }[] = [
  { value: 'book', label: 'Book' },
  { value: 'journal', label: 'Journal article' },
  { value: 'website', label: 'Website' },
  { value: 'news', label: 'News article' },
]

const EMPTY: SourceData = {
  type: 'book',
  authors: '',
  title: '',
  container: '',
  publisher: '',
  city: '',
  year: '',
  month: '',
  day: '',
  volume: '',
  issue: '',
  pages: '',
  doi: '',
  url: '',
  edition: '',
  translators: '',
}

const EXAMPLES: Record<StyleId, SourceData> = {
  apa: {
    ...EMPTY,
    authors: 'Jane Doe\nJohn Roe',
    title: 'The structure of scientific revolutions',
    publisher: 'University Press',
    year: '1962',
  },
  mla: {
    ...EMPTY,
    authors: 'Jane Doe\nJohn Roe',
    title: 'The Structure of Scientific Revolutions',
    publisher: 'University Press',
    year: '1962',
  },
  'chicago-notes': {
    ...EMPTY,
    authors: 'Jane Doe\nJohn Roe',
    title: 'The Structure of Scientific Revolutions',
    publisher: 'University Press',
    city: 'Cambridge',
    year: '1962',
  },
  'chicago-author': {
    ...EMPTY,
    authors: 'Jane Doe\nJohn Roe',
    title: 'The Structure of Scientific Revolutions',
    publisher: 'University Press',
    city: 'Cambridge',
    year: '1962',
  },
  harvard: {
    ...EMPTY,
    authors: 'Jane Doe\nJohn Roe',
    title: 'The Structure of Scientific Revolutions',
    publisher: 'University Press',
    city: 'Cambridge',
    year: '1962',
  },
  ieee: {
    ...EMPTY,
    authors: 'Jane Doe\nJohn Roe',
    title: 'The Structure of Scientific Revolutions',
    publisher: 'University Press',
    city: 'Cambridge',
    year: '1962',
  },
}

export default function CitationGenerator(_props: ToolComponentProps) {
  const [style, setStyle] = useState<StyleId>('apa')
  const [data, setData] = useState<SourceData>(EMPTY)

  const update = <K extends keyof SourceData>(key: K, value: SourceData[K]) => {
    setData((previous) => ({ ...previous, [key]: value }))
  }

  const result = useMemo(() => {
    if (!data.title.trim() && !data.container.trim()) return null
    try {
      return formatCitation(style, data, 1)
    } catch (caught) {
      return caught instanceof Error ? caught.message : 'Could not build the citation.'
    }
  }, [style, data])

  const isError = typeof result === 'string'
  const citation = isError ? null : result
  const authorCount = parseAuthors(data.authors).length
  const styleOption = CITATION_STYLES.find((option) => option.id === style)

  const containerLabel =
    data.type === 'journal'
      ? 'Journal name'
      : data.type === 'news'
        ? 'Newspaper name'
        : data.type === 'website'
          ? 'Website name'
          : 'Series / collection (optional)'

  const showVolume = data.type === 'journal'
  const showCity = data.type !== 'journal' && data.type !== 'website' && data.type !== 'news'
  const showPublisher = data.type === 'book' || data.type === 'website' || data.type === 'news'
  const showPages = data.type === 'journal' || data.type === 'news'
  const showDates = data.type === 'website' || data.type === 'news'

  const plainOutput = citation ? `${citation.reference}\n\nIn-text citation: ${citation.inText}` : ''

  return (
    <ToolShell
      inputTitle="Source details"
      outputTitle="Formatted citation"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <SelectField
            label="Citation style"
            value={style}
            onChange={(value) => setStyle(value as StyleId)}
            options={CITATION_STYLES.map((option) => ({ value: option.id, label: option.label }))}
            hint={styleOption?.note}
          />
          <SelectField
            label="Source type"
            value={data.type}
            onChange={(value) => update('type', value as SourceType)}
            options={SOURCE_TYPES}
          />
          <TextAreaField
            label="Authors (one per line)"
            value={data.authors}
            onChange={(value) => update('authors', value)}
            rows={3}
            placeholder={'Jane Doe\nJohn Roe'}
            hint={`First Last or Last, First — ${authorCount} author${authorCount === 1 ? '' : 's'} detected.`}
          />
          <Field
            label="Title"
            value={data.title}
            onChange={(value) => update('title', value)}
            placeholder="The Structure of Scientific Revolutions"
          />
          <Field
            label={containerLabel}
            value={data.container}
            onChange={(value) => update('container', value)}
            placeholder={data.type === 'journal' ? 'Journal of Molecular Biology' : 'Nature'}
          />
          {showVolume && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Volume" value={data.volume} onChange={(value) => update('volume', value)} placeholder="12" />
              <Field label="Issue" value={data.issue} onChange={(value) => update('issue', value)} placeholder="3" />
            </div>
          )}
          {showPublisher && (
            <Field
              label="Publisher"
              value={data.publisher}
              onChange={(value) => update('publisher', value)}
              placeholder="University Press"
            />
          )}
          {showCity && (
            <Field
              label="Place of publication"
              value={data.city}
              onChange={(value) => update('city', value)}
              placeholder="Cambridge"
              hint="Used by Chicago and Harvard. APA 7 and MLA do not include it."
            />
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Year" value={data.year} onChange={(value) => update('year', value)} placeholder="1962" />
            {showDates && (
              <>
                <Field label="Month" value={data.month} onChange={(value) => update('month', value)} placeholder="May" />
                <Field label="Day" value={data.day} onChange={(value) => update('day', value)} placeholder="5" />
              </>
            )}
          </div>
          {showPages && (
            <Field
              label="Pages"
              value={data.pages}
              onChange={(value) => update('pages', value)}
              placeholder="3-9"
            />
          )}
          {data.type === 'book' && (
            <Field
              label="Edition (optional)"
              value={data.edition}
              onChange={(value) => update('edition', value)}
              placeholder="2nd"
              hint='Written as "2nd" or "Rev." — the style adds "ed." for you.'
            />
          )}
          <TextAreaField
            label="Translators (optional, one per line)"
            value={data.translators}
            onChange={(value) => update('translators', value)}
            rows={2}
            placeholder="John Roe"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => setData(EXAMPLES[style])}
            >
              Load example
            </Button>
            <Button variant="default" onClick={() => setData(EMPTY)}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {isError && <ErrorState title="Could not build that citation" message={result} />}
          {!isError && !citation && (
            <p className="text-sm text-ink-400">
              Fill in at least a title or a source name to see the formatted citation.
            </p>
          )}
          {citation && (
            <>
              <StatRow>
                <StatBox label="Style" value={styleOption?.label ?? style} tone="yellow" />
                <StatBox label="Authors" value={authorCount} tone="blue" />
                <StatBox
                  label="Source type"
                  value={SOURCE_TYPES.find((option) => option.value === data.type)?.label ?? data.type}
                  tone="coral"
                />
              </StatRow>

              <div className="border-2 border-ink bg-card p-4">
                <SubHead>Reference list entry</SubHead>
                <p className="mt-2 break-words text-[15px] leading-relaxed">
                  {citation.referenceSegments.map((part, index) =>
                    part.italic ? (
                      <em key={index}>{part.text}</em>
                    ) : (
                      <span key={index}>{part.text}</span>
                    ),
                  )}
                </p>
              </div>

              <div className="border-2 border-ink bg-accent-mint/40 p-4">
                <SubHead>In-text citation</SubHead>
                <p className="mt-2 font-mono text-sm break-words">{citation.inText}</p>
              </div>

              {citation.notes.length > 0 && (
                <div className="border-2 border-ink bg-accent-yellow/40 p-4">
                  <SubHead>Style notes</SubHead>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-600">
                    {citation.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <CopyButton value={plainOutput} label="Copy citation" size="sm" />
                <DownloadButton
                  value={plainOutput}
                  filename="citation.txt"
                  label="Download .txt"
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
