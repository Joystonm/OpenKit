/**
 * CSV delimiter detector.
 *
 * Works out which delimiter a document uses, which quote character it uses,
 * and converts it to a clean CSV with the delimiter you choose.
 */
import { useId, useMemo, useState } from 'react'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  analyseDelimiters,
  DELIMITER_CANDIDATES,
  parseCsv,
  toCsv,
  type DelimiterGuess,
} from './csv-utils'
import { ResetButton, TextFileDrop, useTextBuffer } from './shared'

/** The delimiter options offered in the UI. */
const DELIMITER_OPTIONS = DELIMITER_CANDIDATES.map((candidate) => ({
  value: candidate.value,
  label: candidate.label,
}))

export default function DelimiterDetector({ tool }: ToolComponentProps) {
  const buffer = useTextBuffer()
  const [delimiter, setDelimiter] = useState<string>('')
  const id = `${tool.id}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

  const report = useMemo(() => analyseDelimiters(buffer.text), [buffer.text])

  const activeDelimiter = delimiter || report.guess.delimiter

  const parsed = useMemo(() => {
    if (buffer.text.trim() === '') return null
    return parseCsv(buffer.text, activeDelimiter)
  }, [buffer.text, activeDelimiter])

  const output = useMemo(() => {
    if (!parsed || parsed.headers.length === 0) return ''
    return toCsv(parsed.headers, parsed.rows, ',')
  }, [parsed])

  const hasContent = buffer.text.trim().length > 0

  return (
    <ToolShell
      inputTitle="Delimited text"
      outputTitle="CSV"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[160px]">
            <label className="label" htmlFor={`${id}-delimiter`}>
              Delimiter
            </label>
            <select
              id={`${id}-delimiter`}
              className="select"
              value={activeDelimiter}
              onChange={(event) => setDelimiter(event.target.value)}
            >
              {DELIMITER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="hint mt-1">
              {delimiter ? 'Using your choice.' : 'Using the detected delimiter.'}
            </p>
          </div>
          <ResetButton onClick={buffer.reset} />
        </div>
      }
      input={
        <>
          <TextFileDrop
            onFile={(file) => void buffer.loadFile(file)}
            loading={buffer.loading}
            accept=".csv,.tsv,.txt,text/csv"
            label="Drop a delimited file here"
            hint="or click to browse — .csv, .tsv, .txt"
          />
          <ToolTextArea
            id={`${id}-text`}
            label="Delimited text"
            value={buffer.text}
            onChange={buffer.setText}
            rows={10}
            placeholder={'name;score;city\nAda;9;London\nGrace;10;New York'}
          />
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox
              label="Detected delimiter"
              value={report.guess.label.replace(/\s+/g, ' ').trim()}
              tone="coral"
              hint={`${Math.round(report.guess.confidence * 100)}% consistent`}
            />
            <StatBox label="Quote style" value={report.quotes.label.trim()} tone="blue" />
            <StatBox
              label="Fields on line 1"
              value={report.fieldCounts[0] ?? 0}
              tone="yellow"
              hint={report.consistent ? 'every line agrees' : 'lines differ'}
            />
            <StatBox
              label="Rows"
              value={parsed ? parsed.rows.length.toLocaleString() : 0}
              tone="mint"
            />
          </StatRow>

          {buffer.error && <ErrorState title="Could not read that file" message={buffer.error} />}

          {hasContent && (
            <div className="border-2 border-ink bg-card p-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-wide">
                Candidates
              </h3>
              <ul className="mt-2 flex flex-col gap-1 text-xs">
                {report.candidates.map((candidate: DelimiterGuess, index: number) => (
                  <li key={candidate.delimiter} className="flex flex-wrap items-center gap-2">
                    <span className="w-24 font-mono">{candidate.label.trim()}</span>
                    <span className="h-2 w-24 border-2 border-ink bg-paper">
                      <span
                        className="block h-full bg-accent-blue"
                        style={{ width: `${Math.round(candidate.confidence * 100)}%` }}
                      />
                    </span>
                    <span className="font-mono text-ink-600">
                      {candidate.fields} fields · {Math.round(candidate.confidence * 100)}%
                    </span>
                    {index === 0 && !delimiter && (
                      <span className="chip chip-mint">detected</span>
                    )}
                  </li>
                ))}
              </ul>
              {report.quotes.mixed && (
                <p className="hint mt-2">
                  This document mixes quote characters — check the parsed result below.
                </p>
              )}
            </div>
          )}

          {parsed && parsed.errors.length > 0 && (
            <ErrorState
              title="Parse warnings"
              message={parsed.errors.join(' · ')}
            />
          )}

          <div aria-live="polite">
            <ToolOutput
              value={output}
              downloadName="converted.csv"
              mime="text/csv"
              emptyMessage="The converted CSV appears here once you paste some delimited text."
            />
          </div>
        </>
      }
    />
  )
}
