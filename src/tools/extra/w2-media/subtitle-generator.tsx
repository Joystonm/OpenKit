import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { readFileAsText } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  buildSrt,
  buildVtt,
  formatSrtTimestamp,
  formatVttTimestamp,
  parseTranscript,
  totalCueDuration,
  validateCues,
  wrapCueText,
  type SubtitleFormat,
} from './subtitles'

const SAMPLE = `00:00:01,000 --> 00:00:04,000
The first line of dialogue.

00:00:05,500 --> 00:00:09,000
A second line, with a little more text in it.

[00:00:12] A line that only carries a start time.`

/**
 * Subtitle Generator — turns a transcript into a real subtitle file.
 *
 * The transcript may carry `start --> end` timings, a bracketed start time,
 * or no timings at all. Cues are numbered, time-coded and written out in the
 * SubRip or WebVTT format, and the result downloads as a `.srt` or `.vtt`
 * file.
 */
export default function SubtitleGeneratorTool(_props: ToolComponentProps) {
  const [source, setSource] = useState('')
  const [format, setFormat] = useState<SubtitleFormat>('srt')
  const [cueDuration, setCueDuration] = useState(3)
  const [wrap, setWrap] = useState(true)
  const [bareInline, setBareInline] = useState(false)
  const [fileName, setFileName] = useState('subtitles')

  const cues = useMemo(() => {
    const parsed = parseTranscript(source, cueDuration, {
      allowBareInlineTimings: bareInline,
    })
    return wrap ? parsed.map((cue) => ({ ...cue, text: wrapCueText(cue.text) })) : parsed
  }, [bareInline, cueDuration, source, wrap])

  const output = useMemo(() => {
    if (cues.length === 0) return ''
    return format === 'srt' ? buildSrt(cues) : buildVtt(cues)
  }, [cues, format])

  const problems = useMemo(() => validateCues(cues), [cues])
  const firstCue = cues[0]
  const lastCue = cues[cues.length - 1]

  const loadFile = async (file: File): Promise<void> => {
    const text = await readFileAsText(file)
    setSource(text)
    const base = file.name.replace(/\.[^.]+$/, '') || 'subtitles'
    setFileName(base)
  }

  return (
    <ToolShell
      inputTitle="Transcript"
      outputTitle="Subtitle file"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="subtitle-format">
                Format
              </label>
              <select
                id="subtitle-format"
                className="select w-40"
                value={format}
                onChange={(e) => setFormat(e.target.value === 'vtt' ? 'vtt' : 'srt')}
              >
                <option value="srt">SubRip (.srt)</option>
                <option value="vtt">WebVTT (.vtt)</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="subtitle-duration">
                Seconds per untimed line
              </label>
              <input
                id="subtitle-duration"
                className="input w-32"
                type="number"
                min={0.5}
                max={30}
                step={0.5}
                value={cueDuration}
                onChange={(e) =>
                  setCueDuration(Math.min(30, Math.max(0.5, Number(e.target.value) || 3)))
                }
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm" htmlFor="subtitle-wrap">
              <input
                id="subtitle-wrap"
                type="checkbox"
                checked={wrap}
                onChange={(e) => setWrap(e.target.checked)}
              />
              Wrap long lines at 42 characters
            </label>
            <label className="flex items-center gap-2 text-sm" htmlFor="subtitle-bare">
              <input
                id="subtitle-bare"
                type="checkbox"
                checked={bareInline}
                onChange={(e) => setBareInline(e.target.checked)}
              />
              Treat a bare leading timestamp as a cue start
            </label>
          </div>
          <p className="text-sm text-ink-600">
            Lines may carry <code className="font-mono">00:00:01,000 --&gt; 00:00:04,000</code>{' '}
            timings, a bracketed start such as <code className="font-mono">[00:00:12]</code>, or
            nothing at all.
          </p>
        </div>
      }
      input={
        <>
          <ToolTextArea
            id="subtitle-source"
            label="Transcript"
            value={source}
            onChange={setSource}
            rows={16}
            placeholder={SAMPLE}
            hint="Paste a transcript, an existing .srt file, or plain dialogue."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setSource(SAMPLE)}>
              Use the sample
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSource('')}>
              Clear
            </Button>
          </div>
          <FileDrop
            onFiles={(files) => {
              const next = files[0]
              if (next) void loadFile(next)
            }}
            accept=".srt,.vtt,text/plain"
            label="Drop an .srt or .vtt file to convert it"
            hint="The text is read in the browser and never uploaded"
          />
        </>
      }
      output={
        <div aria-live="polite" className="flex flex-col gap-3">
          <StatRow>
            <StatBox label="Cues" value={String(cues.length)} tone="yellow" />
            <StatBox
              label="On screen"
              value={`${totalCueDuration(cues).toFixed(1)} s`}
              tone="blue"
              hint="total cue time"
            />
            <StatBox
              label="First cue"
              value={firstCue ? formatTime(firstCue.start, format) : '—'}
              tone="coral"
            />
            <StatBox
              label="Last cue ends"
              value={lastCue ? formatTime(lastCue.end, format) : '—'}
              tone="mint"
            />
          </StatRow>

          {problems.length > 0 && (
            <div className="border-2 border-coral bg-card px-3 py-2">
              <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                Timing problems
              </h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-ink-700">
                {problems.slice(0, 8).map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
              {problems.length > 8 && (
                <p className="mt-1 text-xs text-ink-600">
                  …and {problems.length - 8} more.
                </p>
              )}
            </div>
          )}

          <ToolOutput
            value={output}
            downloadName={`${fileName}.${format}`}
            mime={format === 'srt' ? 'application/x-subrip;charset=utf-8' : 'text/vtt;charset=utf-8'}
            copyLabel="Copy subtitles"
            downloadLabel={`Download .${format}`}
            emptyMessage="Paste a transcript on the left to build a subtitle file."
          />
        </div>
      }
    />
  )
}

/** Format a time the way the chosen subtitle format does. */
function formatTime(seconds: number, format: SubtitleFormat): string {
  return format === 'srt' ? formatSrtTimestamp(seconds) : formatVttTimestamp(seconds)
}
