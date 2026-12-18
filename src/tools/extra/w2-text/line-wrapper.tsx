import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { wrapText } from './lib'
import { CheckField, LiveRegion, NumberField } from './shared'

/**
 * Hard-wraps text at a fixed column width.
 *
 * Two behaviours matter: whether the line breaks already in the text are kept
 * (or the text is re-flowed as one paragraph), and whether wrapping happens
 * on word boundaries or exactly at the column.
 */
export default function LineWrapperTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [width, setWidth] = useState(80)
  const [preserveNewlines, setPreserveNewlines] = useState(true)
  const [breakOnWords, setBreakOnWords] = useState(true)

  const output = useMemo(
    () => wrapText(text, { width, preserveNewlines, breakOnWords }),
    [text, width, preserveNewlines, breakOnWords],
  )

  const stats = useMemo(() => {
    const outputLines = output === '' ? [] : output.split('\n')
    const longest = outputLines.reduce((max, line) => Math.max(max, line.length), 0)
    const overlong = outputLines.filter((line) => line.length > width).length
    return { lineCount: outputLines.length, longest, overlong }
  }, [output, width])

  return (
    <ToolShell
      inputTitle="Text"
      outputTitle={`${tool.name} result`}
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <NumberField
            id="wrap-width"
            label="Column width"
            value={width}
            onChange={setWidth}
            min={1}
            max={500}
            widthClass="w-28"
            hint="Characters per line"
          />
          <CheckField
            id="preserve-newlines"
            label="Preserve existing line breaks"
            checked={preserveNewlines}
            onChange={setPreserveNewlines}
          />
          <CheckField
            id="break-on-words"
            label="Break on word boundaries"
            checked={breakOnWords}
            onChange={setBreakOnWords}
          />
        </div>
      }
      input={
        <>
          <ToolTextArea
            id="wrapper-input"
            label="Text to wrap"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste a long paragraph to wrap it…"
            hint={
              breakOnWords
                ? 'Words longer than the width are split mid-word.'
                : 'Text is cut at exactly the column width, even in the middle of a word.'
            }
          />
          <Button variant="primary" onClick={() => setText('')}>
            Clear
          </Button>
        </>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Lines" value={stats.lineCount} tone="mint" />
            <StatBox label="Longest line" value={stats.longest} tone="yellow" />
            <StatBox
              label="Over width"
              value={stats.overlong}
              tone={stats.overlong > 0 ? 'coral' : 'blue'}
              hint={stats.overlong > 0 ? 'Long words that could not be split' : undefined}
            />
          </StatRow>
          <ToolOutput
            value={output}
            downloadName="wrapped-text.txt"
            emptyMessage="The wrapped text appears here."
          />
          <p className="hint">
            {preserveNewlines
              ? 'Each existing line is wrapped on its own, and the line breaks are kept.'
              : 'Every line break is turned into a space and the whole text is re-flowed.'}
          </p>
        </LiveRegion>
      }
    />
  )
}
