import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button, IconButton } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { SelectField, SubHead, TextAreaField } from './ui'
import {
  BooleanError,
  buildTruthTable,
  collectAllVariables,
  parseBoolean,
  prettyBoolean,
} from './boolean'

const MAX_VARIABLES = 5

/* ------------------------------------------------------------------ */
/* Truth Table Generator                                               */
/* ------------------------------------------------------------------ */

function TruthTableGenerator(_props: ToolComponentProps) {
  const [input, setInput] = useState('a AND NOT b\nNOT (a OR b)\na XOR b')

  const parsed = useMemo(() => {
    const sources = input
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)

    if (sources.length === 0) {
      return { error: 'Enter at least one expression.', expressions: [], rows: [], variables: [] }
    }

    try {
      const pretty = sources.map((source) => prettyBoolean(parseBoolean(source)))
      const variables = collectAllVariables(sources)
      if (variables.length > MAX_VARIABLES) {
        throw new BooleanError(
          `This tool handles up to ${MAX_VARIABLES} variables, but these expressions use ${variables.length}.`,
        )
      }
      const table = buildTruthTable(sources)
      return { error: null, expressions: pretty, rows: table.rows, variables: table.variables }
    } catch (caught) {
      const message =
        caught instanceof BooleanError
          ? caught.message
          : caught instanceof Error
            ? caught.message
            : 'Could not build the truth table.'
      return { error: message, expressions: [], rows: [], variables: [] }
    }
  }, [input])

  const report = useMemo(() => {
    if (!parsed.expressions.length) return ''
    const header = [...parsed.variables, ...parsed.expressions].join('\t')
    const body = parsed.rows
      .map((row) =>
        [...parsed.variables.map((name) => (row.assignment[name] ? '1' : '0')), ...row.values.map((value) => (value ? '1' : '0'))].join(
          '\t',
        ),
      )
      .join('\n')
    return `${header}\n${body}`
  }, [parsed])

  return (
    <ToolShell
      inputTitle="Expressions"
      outputTitle="Truth table"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="Boolean expressions (one per line)"
            value={input}
            onChange={setInput}
            rows={6}
            placeholder="a AND NOT b"
            hint="Operators: AND OR NOT XOR, or & | ! ^. Parentheses are supported."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setInput('a AND NOT b\nNOT (a OR b)\na XOR b')}>
              Load example
            </Button>
            <Button variant="default" onClick={() => setInput('')}>
              Clear
            </Button>
          </div>
          <div className="border-2 border-ink bg-card p-3 text-sm">
            <SubHead>Syntax</SubHead>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink-600">
              <li>
                <span className="font-mono">NOT</span> binds tightest, then <span className="font-mono">AND</span>,{' '}
                then <span className="font-mono">XOR</span>, then <span className="font-mono">OR</span>.
              </li>
              <li>
                Variables are single letters such as <span className="font-mono">a</span>,{' '}
                <span className="font-mono">b</span>, <span className="font-mono">c</span>;{' '}
                <span className="font-mono">TRUE</span> and <span className="font-mono">FALSE</span> are constants.
              </li>
              <li>Up to {MAX_VARIABLES} variables per table.</li>
            </ul>
          </div>
        </>
      }
      output={
        <>
          {parsed.error && <ErrorState title="Could not evaluate that" message={parsed.error} />}

          {!parsed.error && (
            <>
              <StatRow>
                <StatBox label="Expressions" value={parsed.expressions.length} tone="yellow" />
                <StatBox label="Variables" value={parsed.variables.length} tone="blue" />
                <StatBox label="Rows" value={parsed.rows.length} tone="coral" />
                <StatBox label="Cells" value={parsed.rows.length * (parsed.variables.length + parsed.expressions.length)} />
              </StatRow>

              {parsed.expressions.length > 0 && (
                <div className="border-2 border-ink bg-card p-3">
                  <SubHead>Readable form</SubHead>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 font-mono text-[13px]">
                    {parsed.expressions.map((expression, index) => (
                      <li key={index}>{expression}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="max-w-full overflow-x-auto">
                <table className="border-collapse text-sm">
                  <thead>
                    <tr>
                      {parsed.variables.map((variable) => (
                        <th
                          key={variable}
                          className="border-2 border-ink bg-accent-blue px-3 py-2 font-display text-sm"
                        >
                          {variable}
                        </th>
                      ))}
                      {parsed.expressions.map((expression, index) => (
                        <th
                          key={index}
                          className="border-2 border-ink bg-accent-yellow px-3 py-2 font-mono text-xs"
                        >
                          {expression}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {parsed.variables.map((variable) => (
                          <td
                            key={variable}
                            className="border-2 border-ink bg-card px-3 py-1.5 font-mono"
                          >
                            {row.assignment[variable] ? 1 : 0}
                          </td>
                        ))}
                        {row.values.map((value, valueIndex) => (
                          <td
                            key={valueIndex}
                            className={`border-2 border-ink px-3 py-1.5 font-mono font-bold ${
                              value ? 'bg-accent-mint' : 'bg-card'
                            }`}
                          >
                            {value ? 1 : 0}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={report} label="Copy table" size="sm" />
                <DownloadButton value={report} filename="truth-table.tsv" label="Download .tsv" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Logic Gate Simulator                                                */
/* ------------------------------------------------------------------ */

type GateType = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR'

const GATE_TYPES: GateType[] = ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR']

interface Gate {
  id: number
  type: GateType
  inputA: string
  inputB: string
}

interface SimulatorState {
  switches: boolean[]
  gates: Gate[]
}

function applyGate(type: GateType, a: boolean, b: boolean): boolean {
  switch (type) {
    case 'AND':
      return a && b
    case 'OR':
      return a || b
    case 'NOT':
      return !a
    case 'NAND':
      return !(a && b)
    case 'NOR':
      return !(a || b)
    case 'XOR':
      return a !== b
  }
}

/** Evaluate the whole circuit for one set of switch values. */
function evaluateCircuit(
  state: SimulatorState,
  switchValues: boolean[],
): { gates: boolean[]; output: boolean | null } {
  const signals = new Map<string, boolean>()
  switchValues.forEach((value, index) => signals.set(`S${index + 1}`, value))

  const gateValues: boolean[] = []
  state.gates.forEach((gate, index) => {
    const a = signals.get(gate.inputA) ?? false
    const b = gate.type === 'NOT' ? false : (signals.get(gate.inputB) ?? false)
    const value = applyGate(gate.type, a, b)
    gateValues.push(value)
    signals.set(`G${index + 1}`, value)
  })

  const output = gateValues.length > 0 ? gateValues[gateValues.length - 1] : null
  return { gates: gateValues, output }
}

function LogicGateSimulator(_props: ToolComponentProps) {
  const [state, setState] = useState<SimulatorState>({
    switches: [false, true],
    gates: [
      { id: 1, type: 'AND', inputA: 'S1', inputB: 'S2' },
      { id: 2, type: 'NOT', inputA: 'G1', inputB: 'G1' },
    ],
  })

  const updateGate = (index: number, patch: Partial<Gate>) => {
    setState((previous) => ({
      ...previous,
      gates: previous.gates.map((gate, position) =>
        position === index ? { ...gate, ...patch } : gate,
      ),
    }))
  }

  const toggleSwitch = (index: number) => {
    setState((previous) => ({
      ...previous,
      switches: previous.switches.map((value, position) => (position === index ? !value : value)),
    }))
  }

  const signalOptions = (current: SimulatorState, gateIndex: number): string[] => {
    const options = current.switches.map((_, index) => `S${index + 1}`)
    for (let index = 0; index < gateIndex; index += 1) options.push(`G${index + 1}`)
    return options
  }

  const addGate = () => {
    setState((previous) => {
      const index = previous.gates.length
      const options = signalOptions(previous, index)
      const first = options[0] ?? 'S1'
      return {
        ...previous,
        gates: [
          ...previous.gates,
          { id: index + 1, type: 'AND', inputA: first, inputB: options[1] ?? first },
        ],
      }
    })
  }

  const removeGate = (index: number) => {
    setState((previous) => {
      const gates = previous.gates.filter((_, position) => position !== index)
      // Gate names shift down when one is removed, so fix any wire that pointed at it.
      const remap = (signal: string): string => {
        const match = signal.match(/^G(\d+)$/)
        if (!match) return signal
        const referenced = Number(match[1]) - 1
        if (referenced === index) return gates.length > 0 ? `G${gates.length}` : 'S1'
        if (referenced > index) return `G${referenced}`
        return signal
      }
      return {
        ...previous,
        gates: gates.map((gate, position) => ({
          ...gate,
          id: position + 1,
          inputA: remap(gate.inputA),
          inputB: remap(gate.inputB),
        })),
      }
    })
  }

  const live = useMemo(() => evaluateCircuit(state, state.switches), [state])

  const table = useMemo(() => {
    const rows: { inputs: boolean[]; gates: boolean[]; output: boolean | null }[] = []
    const total = 1 << state.switches.length
    for (let mask = 0; mask < total; mask += 1) {
      const switchValues = state.switches.map((_, index) => ((mask >> index) & 1) === 1)
      const result = evaluateCircuit(state, switchValues)
      rows.push({ inputs: switchValues, gates: result.gates, output: result.output })
    }
    return rows
  }, [state])

  const report = useMemo(() => {
    const lines = [
      `Circuit: ${state.switches
        .map((_, index) => `S${index + 1}`)
        .join(', ')} → ${state.gates.map((_gate, index) => `G${index + 1}`).join(' → ') || '(no gates)'}`,
      '',
      ...state.gates.map(
        (gate, index) =>
          `G${index + 1} = ${gate.type}(${gate.inputA}${gate.type === 'NOT' ? '' : `, ${gate.inputB}`}) = ${
            live.gates[index] ? 1 : 0
          }`,
      ),
      '',
      `Output = ${live.output === null ? 'no gate connected' : live.output ? 1 : 0}`,
    ]
    return lines.join('\n')
  }, [state, live])

  return (
    <ToolShell
      inputTitle="Circuit"
      outputTitle="Simulation"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <div>
            <SubHead>Switches</SubHead>
            <div className="mt-2 flex flex-wrap gap-2">
              {state.switches.map((value, index) => (
                <Button
                  key={index}
                  variant={value ? 'primary' : 'default'}
                  onClick={() => toggleSwitch(index)}
                  aria-label={`Toggle switch S${index + 1}`}
                >
                  S{index + 1}: {value ? '1' : '0'}
                </Button>
              ))}
              {state.switches.length < 4 && (
                <Button variant="ghost" onClick={() => setState((previous) => ({ ...previous, switches: [...previous.switches, false] }))}>
                  + Switch
                </Button>
              )}
              {state.switches.length > 1 && (
                <Button
                  variant="ghost"
                  onClick={() => setState((previous) => ({ ...previous, switches: previous.switches.slice(0, -1) }))}
                >
                  − Switch
                </Button>
              )}
            </div>
          </div>

          <div>
            <SubHead>Gates</SubHead>
            <p className="hint mt-1">
              Each gate can read any switch or any gate above it. The last gate drives the output lamp.
            </p>
            <div className="mt-2 flex flex-col gap-2">
              {state.gates.map((gate, index) => {
                const options = signalOptions(state, index)
                const value = live.gates[index]
                return (
                  <div
                    key={gate.id}
                    className="flex flex-col gap-2 border-2 border-ink bg-card p-3 sm:flex-row sm:items-end"
                  >
                    <div className="sm:w-28">
                      <SelectField
                        label={`Gate ${index + 1} type`}
                        value={gate.type}
                        onChange={(value) => updateGate(index, { type: value as GateType })}
                        options={GATE_TYPES.map((type) => ({ value: type, label: type }))}
                      />
                    </div>
                    <div className="sm:w-32">
                      <SelectField
                        label="Input A"
                        value={gate.inputA}
                        onChange={(value) => updateGate(index, { inputA: value })}
                        options={options.map((option) => ({ value: option, label: option }))}
                      />
                    </div>
                    {gate.type !== 'NOT' && (
                      <div className="sm:w-32">
                        <SelectField
                          label="Input B"
                          value={gate.inputB}
                          onChange={(value) => updateGate(index, { inputB: value })}
                          options={options.map((option) => ({ value: option, label: option }))}
                        />
                      </div>
                    )}
                    <span
                      className={`chip ${value ? 'chip-mint' : 'chip-coral'}`}
                      aria-label={`Gate ${index + 1} output`}
                    >
                      G{index + 1} = {value ? 1 : 0}
                    </span>
                    <IconButton
                      label={`Remove gate ${index + 1}`}
                      variant="danger"
                      onClick={() => removeGate(index)}
                    >
                      ×
                    </IconButton>
                  </div>
                )
              })}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="primary" onClick={addGate} disabled={state.gates.length >= 8}>
                Add gate
              </Button>
              <Button
                variant="default"
                onClick={() =>
                  setState({
                    switches: [false, true],
                    gates: [
                      { id: 1, type: 'AND', inputA: 'S1', inputB: 'S2' },
                      { id: 2, type: 'NOT', inputA: 'G1', inputB: 'G1' },
                    ],
                  })
                }
              >
                Reset
              </Button>
            </div>
          </div>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Switches" value={state.switches.length} tone="yellow" />
            <StatBox label="Gates" value={state.gates.length} tone="blue" />
            <StatBox
              label="Output"
              value={live.output === null ? '—' : live.output ? '1 (on)' : '0 (off)'}
              tone="coral"
            />
            <StatBox label="Rows" value={table.length} tone="mint" />
          </StatRow>

          <div className="border-2 border-ink bg-card p-4">
            <SubHead>Wiring</SubHead>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-[13px]">{report}</pre>
          </div>

          <div className="max-w-full overflow-x-auto">
            <table className="border-collapse text-sm">
              <thead>
                <tr>
                  {state.switches.map((_, index) => (
                    <th key={index} className="border-2 border-ink bg-accent-blue px-3 py-2 font-display text-sm">
                      S{index + 1}
                    </th>
                  ))}
                  {state.gates.map((gate, index) => (
                    <th key={gate.id} className="border-2 border-ink bg-accent-yellow px-3 py-2 font-display text-xs">
                      G{index + 1} ({gate.type})
                    </th>
                  ))}
                  <th className="border-2 border-ink bg-accent-mint px-3 py-2 font-display text-xs">OUT</th>
                </tr>
              </thead>
              <tbody>
                {table.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.inputs.map((value, index) => (
                      <td key={index} className="border-2 border-ink bg-card px-3 py-1.5 font-mono">
                        {value ? 1 : 0}
                      </td>
                    ))}
                    {row.gates.map((value, index) => (
                      <td
                        key={index}
                        className={`border-2 border-ink px-3 py-1.5 font-mono font-bold ${
                          value ? 'bg-accent-mint' : 'bg-card'
                        }`}
                      >
                        {value ? 1 : 0}
                      </td>
                    ))}
                    <td
                      className={`border-2 border-ink px-3 py-1.5 font-mono font-bold ${
                        row.output ? 'bg-accent-mint' : 'bg-card'
                      }`}
                    >
                      {row.output === null ? '—' : row.output ? 1 : 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="hint">
            The table shows every combination of the switches, so you can check the circuit by hand before you rely on
            it.
          </p>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={report} label="Copy wiring" size="sm" />
            <DownloadButton value={report} filename="logic-circuit.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

export default function EducationLogicTool({ tool }: ToolComponentProps) {
  if (tool.id === 'logic-gate-simulator') {
    return <LogicGateSimulator tool={tool} />
  }
  return <TruthTableGenerator tool={tool} />
}
