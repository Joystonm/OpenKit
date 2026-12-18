import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { countAsciiLetters, rotN } from './lib'
import { LiveRegion, NumberField, SegmentedControl } from './shared'

const PRESETS = [1, 5, 10, 13, 17, 25]

/**
 * ROT-N Caesar cipher.
 *
 * ROT13 is the classic variant, but any rotation from 1 to 25 works, and the
 * same control encodes and decodes because a rotation is its own inverse.
 */
export default function RotTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [shift, setShift] = useState(13)
  const [direction, setDirection] = useState<'encode' | 'decode'>('encode')

  const rotation = ((shift % 26) + 26) % 26
  const amount = direction === 'encode' ? rotation : (26 - rotation) % 26

  const output = useMemo(() => rotN(text, amount), [text, amount])

  const changed = useMemo(() => {
    let count = 0
    const source = [...text]
    const target = [...output]
    for (let i = 0; i < source.length; i += 1) {
      if (source[i] !== target[i]) count += 1
    }
    return count
  }, [text, output])

  const letterCount = useMemo(() => countAsciiLetters(text), [text])

  return (
    <ToolShell
      inputTitle="Plain text"
      outputTitle={
        direction === 'encode' ? `${tool.name} output` : `Decoded ${tool.name.toLowerCase()}`
      }
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <SegmentedControl
            id="rot-direction"
            label="Direction"
            value={direction}
            options={[
              { value: 'encode', label: 'Encode' },
              { value: 'decode', label: 'Decode' },
            ]}
            onChange={setDirection}
          />
          <NumberField
            id="rot-shift"
            label="Rotation (ROT-N)"
            value={shift}
            onChange={setShift}
            min={0}
            max={25}
            widthClass="w-28"
            hint="0–25"
          />
          <div className="flex flex-wrap items-center gap-2 pb-1">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Presets
            </span>
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setShift(preset)}
                className="chip cursor-pointer"
                aria-label={`Use rotation ${preset}`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      }
      input={
        <>
          <ToolTextArea
            id="rot-input"
            label="Input"
            value={text}
            onChange={setText}
            rows={10}
            placeholder="Type or paste the text to rotate…"
            hint="Only A–Z and a–z are rotated. Digits, punctuation and other scripts pass through unchanged."
          />
          <Button variant="primary" onClick={() => setText('')}>
            Clear
          </Button>
        </>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox label="Rotation" value={`ROT${rotation}`} tone="yellow" />
            <StatBox label="Letters changed" value={changed} tone="blue" />
            <StatBox
              label="Letters in input"
              value={`${letterCount}`}
              tone="mint"
              hint={letterCount === 0 ? 'Nothing to rotate yet' : undefined}
            />
          </StatRow>
          <ToolOutput
            value={output}
            downloadName={`rot${rotation}.txt`}
            emptyMessage="The rotated text appears here."
          />
          <p className="hint">
            ROT-N is a Caesar cipher: every letter is shifted {rotation} places through the
            alphabet. It is trivially reversible and is not a substitute for real encryption.
          </p>
        </LiveRegion>
      }
    />
  )
}
