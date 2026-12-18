import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import {
  UNICODE_STYLES,
  applyUnicodeStyle,
  countChanged,
  removeUnicodeStyle,
  stripToPlain,
  type UnicodeStyle,
} from './lib/unicode-styles'

/**
 * Unicode Text Formatter — turns ordinary text into decorated Unicode.
 *
 * The mapping tables live in `lib/unicode-styles.ts`. Nothing is sent
 * anywhere: the conversion happens in this tab.
 */

const SAMPLE = 'OpenKit — 620 free tools'

export default function UnicodeTextFormatterTool(_props: ToolComponentProps) {
  const [text, setText] = useState(SAMPLE)
  const [style, setStyle] = useState<UnicodeStyle>('bold')
  const [mode, setMode] = useState<'apply' | 'remove'>('apply')

  const output = useMemo(() => {
    if (!text) return ''
    return mode === 'apply'
      ? applyUnicodeStyle(text, style)
      : removeUnicodeStyle(text, style)
  }, [mode, style, text])

  const plain = useMemo(() => stripToPlain(text), [text])
  const changed = useMemo(() => countChanged(text, style), [style, text])
  const info = UNICODE_STYLES.find((entry) => entry.value === style)

  return (
    <ToolShell
      inputTitle="Text"
      outputTitle="Styled text"
      input={
        <>
          <ToolTextArea
            label="Your text"
            id="unicode-input"
            value={text}
            onChange={setText}
            rows={8}
            placeholder="Type or paste your text…"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="unicode-style">
                Style
              </label>
              <select
                id="unicode-style"
                className="select"
                value={style}
                onChange={(event) => setStyle(event.target.value as UnicodeStyle)}
              >
                {UNICODE_STYLES.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
              {info && <p className="hint mt-1">{info.hint}</p>}
            </div>
            <div>
              <label className="label" htmlFor="unicode-mode">
                Direction
              </label>
              <select
                id="unicode-mode"
                className="select"
                value={mode}
                onChange={(event) => setMode(event.target.value as 'apply' | 'remove')}
              >
                <option value="apply">Apply the style</option>
                <option value="remove">Remove the style</option>
              </select>
              <p className="hint mt-1">
                Removing is a best-effort undo, not a perfect one.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setText(plain)}
              disabled={plain === text}
            >
              Strip the styling
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setText('')} disabled={!text}>
              Clear
            </Button>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Style" value={info?.label ?? style} tone="yellow" />
            <StatBox label="Characters" value={text.length} tone="blue" />
            <StatBox label="Changed" value={changed} tone="mint" />
            <StatBox label="Plain length" value={plain.length} />
          </StatRow>

          <ToolOutput
            value={output}
            downloadName="styled-text.txt"
            emptyMessage="Your styled text appears here."
          />

          <p className="hint">
            These are the real Unicode characters — the same ones you would get from a phone
            keyboard. They only render in full on some platforms, and they can be a problem for
            screen readers and for search engines, so they suit titles and short labels better
            than body copy.
          </p>
        </>
      }
    />
  )
}
