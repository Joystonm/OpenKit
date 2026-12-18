import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import type { ToolComponentProps } from '@/types/tool'
import { convertCase } from '@/utils/text'

const CASE_MODES = [
  { value: 'upper', label: 'UPPERCASE' },
  { value: 'lower', label: 'lowercase' },
  { value: 'title', label: 'Title Case' },
  { value: 'sentence', label: 'Sentence case' },
  { value: 'camel', label: 'camelCase' },
  { value: 'pascal', label: 'PascalCase' },
  { value: 'kebab', label: 'kebab-case' },
  { value: 'snake', label: 'snake_case' },
  { value: 'constant', label: 'CONSTANT_CASE' },
  { value: 'alternating', label: 'aLtErNaTiNg' },
]

export default function CaseConverterTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')

  // Each catalogue entry maps to a fixed mode so the route is meaningful.
  const fixedMode = useMemo(() => {
    const map: Record<string, string> = {
      'case-converter': '',
      'uppercase-converter': 'upper',
      'lowercase-converter': 'lower',
      'title-case-converter': 'title',
      'sentence-case-converter': 'sentence',
      'camel-case-converter': 'camel',
      'pascal-case-converter': 'pascal',
      'kebab-case-converter': 'kebab',
      'snake-case-converter': 'snake',
      'constant-case-converter': 'constant',
      'alternating-case-converter': 'alternating',
    }
    return map[tool.id] ?? ''
  }, [tool.id])

  const [mode, setMode] = useState(fixedMode)

  const activeMode = fixedMode || mode
  const output = useMemo(() => convertCase(text, activeMode), [text, activeMode])

  const isFixed = fixedMode !== ''
  const modeLabel = CASE_MODES.find((m) => m.value === activeMode)?.label ?? 'UPPERCASE'

  return (
    <ToolShell
      inputTitle="Input"
      outputTitle={`${modeLabel} output`}
      input={
        <>
          <ToolTextArea
            value={text}
            onChange={setText}
            placeholder="Type or paste your text…"
            rows={12}
          />
          {!isFixed && (
            <div>
              <label className="label" htmlFor="case-mode">
                Convert to
              </label>
              <select
                id="case-mode"
                className="select"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
              >
                {CASE_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </>
      }
      output={
        <ToolOutput
          value={output}
          downloadName="converted-text.txt"
          emptyMessage="Converted text appears here."
        />
      }
    />
  )
}
