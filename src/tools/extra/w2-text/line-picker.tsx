import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { pickRandomLines } from './lib'
import { CheckField, LiveRegion, NumberField } from './shared'

/**
 * Picks a random sample of lines from a block of text.
 *
 * The result is recomputed whenever the text, the count or the replacement
 * setting changes, and the "Pick again" button re-rolls it without touching
 * the input.
 */
export default function LinePickerTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [count, setCount] = useState(3)
  const [withoutReplacement, setWithoutReplacement] = useState(true)
  const [roll, setRoll] = useState(0)

  const lines = useMemo(() => text.split(/\r\n|\r|\n/), [text])

  const picked = useMemo(
    () => pickRandomLines(lines, count, withoutReplacement),
    // `roll` is the re-roll trigger — it is deliberately part of the deps.
    [lines, count, withoutReplacement, roll],
  )

  const available = lines.filter((line) => line.trim() !== '').length

  return (
    <ToolShell
      inputTitle="Source lines"
      outputTitle={`${tool.name} result`}
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <NumberField
            id="pick-count"
            label="How many lines"
            value={count}
            onChange={setCount}
            min={0}
            max={999}
            widthClass="w-28"
            hint={available > 0 ? `${available} non-empty line${available === 1 ? '' : 's'}` : undefined}
          />
          <CheckField
            id="without-replacement"
            label="Without replacement (never repeat a line)"
            checked={withoutReplacement}
            onChange={setWithoutReplacement}
          />
          <Button variant="primary" onClick={() => setRoll((value) => value + 1)}>
            Pick again
          </Button>
        </div>
      }
      input={
        <>
          <ToolTextArea
            id="picker-input"
            label="One item per line"
            value={text}
            onChange={setText}
            rows={12}
            placeholder={'Alpha\nBravo\nCharlie\nDelta'}
            hint="Blank lines are ignored."
          />
          <Button variant="secondary" onClick={() => setText('')}>
            Clear
          </Button>
        </>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Lines picked" value={picked.length} tone="mint" />
            <StatBox label="Lines available" value={available} tone="yellow" />
            <StatBox
              label="Mode"
              value={withoutReplacement ? 'No repeats' : 'With repeats'}
              tone="blue"
            />
          </StatRow>
          <ToolOutput
            value={picked.join('\n')}
            downloadName="picked-lines.txt"
            emptyMessage="The picked lines appear here."
          />
          {!withoutReplacement && picked.length > available && (
            <p className="hint">
              More lines were requested than are available, so some lines repeat.
            </p>
          )}
          {withoutReplacement && count > available && available > 0 && (
            <p className="hint">
              Only {available} non-empty line{available === 1 ? '' : 's'} available, so{' '}
              {available} were picked.
            </p>
          )}
          <p className="hint">Random selection — press “Pick again” for a new draw.</p>
        </LiveRegion>
      }
    />
  )
}
