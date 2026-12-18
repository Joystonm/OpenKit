import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput, ToolInput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  CHMOD_PRESETS,
  calculateSubnet,
  chmodFromNumeric,
  chmodFromSymbolic,
  convertBases,
  explainCron,
  nextRuns,
  parseCron,
} from './lib/reference'
import { ResetButton, ToolError, ToolSelect } from './ui'

/**
 * Reference calculators: number bases, cron expressions, IPv4 subnets and
 * Unix file permissions.
 */

const BASE_OPTIONS = [
  { value: '2', label: 'Base 2 (binary)' },
  { value: '8', label: 'Base 8 (octal)' },
  { value: '10', label: 'Base 10 (decimal)' },
  { value: '16', label: 'Base 16 (hexadecimal)' },
  { value: '32', label: 'Base 32' },
  { value: '36', label: 'Base 36' },
]

const BASE_NAMES: Record<number, string> = {
  2: 'Binary',
  8: 'Octal',
  10: 'Decimal',
  16: 'Hexadecimal',
  32: 'Base 32',
  36: 'Base 36',
}

function safe<T>(run: () => T): { value: T | null; error: string | null } {
  try {
    return { value: run(), error: null }
  } catch (error) {
    return {
      value: null,
      error: error instanceof Error ? error.message : 'The input could not be processed.',
    }
  }
}

export default function DeveloperReferenceTool({ tool }: ToolComponentProps) {
  const [number, setNumber] = useState('')
  const [fromBase, setFromBase] = useState('10')

  const [cronExpression, setCronExpression] = useState('0 9 * * 1-5')

  const [subnet, setSubnet] = useState('192.168.1.0/24')

  const [chmodInput, setChmodInput] = useState('755')
  const [chmodMode, setChmodMode] = useState<'numeric' | 'symbolic'>('numeric')

  const conversion = useMemo(() => convertBases(number, Number(fromBase)), [number, fromBase])

  const cron = useMemo(() => {
    if (cronExpression.trim() === '') {
      return {
        schedule: null as ReturnType<typeof parseCron> | null,
        explanation: '',
        runs: [] as Date[],
        error: null as string | null,
      }
    }
    try {
      const schedule = parseCron(cronExpression)
      return {
        schedule,
        explanation: explainCron(schedule),
        runs: nextRuns(schedule, new Date(), 5),
        error: null as string | null,
      }
    } catch (error) {
      return {
        schedule: null,
        explanation: '',
        runs: [],
        error: error instanceof Error ? error.message : 'The expression is not valid.',
      }
    }
  }, [cronExpression])

  const subnetInfo = useMemo(
    () => safe(() => calculateSubnet(subnet)),
    [subnet],
  )

  const chmod = useMemo(() => {
    if (chmodInput.trim() === '') {
      return { value: null as ReturnType<typeof chmodFromNumeric> | null, error: null as string | null }
    }
    try {
      return {
        value:
          chmodMode === 'numeric' ? chmodFromNumeric(chmodInput) : chmodFromSymbolic(chmodInput),
        error: null as string | null,
      }
    } catch (error) {
      return {
        value: null,
        error: error instanceof Error ? error.message : 'The mode is not valid.',
      }
    }
  }, [chmodInput, chmodMode])

  switch (tool.id) {
    case 'number-base-converter': {
      const rows = conversion.results
      return (
        <ToolShell
          inputTitle="Number"
          outputTitle="All bases"
          input={
            <>
              <ToolInput
                label="Value"
                id="number-base-value"
                value={number}
                onChange={setNumber}
                placeholder="255"
                hint="Integers of any size are converted exactly."
              />
              <ToolSelect
                label="The value is in"
                id="number-base-from"
                value={fromBase}
                onChange={setFromBase}
                options={BASE_OPTIONS}
              />
              <ResetButton onClick={() => { setNumber(''); setFromBase('10') }} />
            </>
          }
          output={
            <>
              {conversion.error && <ToolError message={conversion.error} />}
              {!conversion.error && rows.length === 0 && (
                <EmptyState
                  title="Nothing to convert yet"
                  description="Enter a number on the left to see it in every base."
                />
              )}
              {!conversion.error && rows.length > 0 && (
                <>
                  <StatRow>
                    <StatBox label="Bases" value={rows.length} tone="blue" />
                    <StatBox label="Digits" value={number.trim().length} tone="yellow" />
                  </StatRow>
                  <Panel title="Conversions">
                    <ul className="flex flex-col gap-3">
                      {rows.map((row) => (
                        <li key={row.base} className="min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                              {BASE_NAMES[row.base] ?? `Base ${row.base}`}
                            </span>
                            <CopyButton value={row.value} label="Copy" size="sm" variant="ghost" />
                          </div>
                          <p className="mt-1 break-all font-mono text-[13px]">{row.value}</p>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                  <ToolOutput
                    value={rows.map((row) => `${BASE_NAMES[row.base] ?? row.base}: ${row.value}`).join('\n')}
                    downloadName="bases.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Enter a number on the left to convert it."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'cron-schedule-explainer':
      return (
        <ToolShell
          inputTitle="Expression"
          outputTitle="Explanation"
          input={
            <>
              <ToolTextArea
                label="Cron expression"
                id="cron-expression-input"
                value={cronExpression}
                onChange={setCronExpression}
                rows={4}
                placeholder="0 9 * * 1-5"
                hint="Five fields: minute hour day-of-month month day-of-week."
              />
              <div className="flex flex-wrap gap-2">
                {['* * * * *', '0 * * * *', '0 9 * * 1-5', '*/5 * * * *', '0 0 1 * *'].map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="chip border-ink bg-card text-ink hover:bg-accent-yellow"
                      onClick={() => setCronExpression(preset)}
                    >
                      {preset}
                    </button>
                  ),
                )}
                <ResetButton onClick={() => setCronExpression('')} label="Clear" />
              </div>
            </>
          }
          output={
            <>
              {cron.error && <ToolError title="Invalid cron expression" message={cron.error} />}
              {!cron.error && !cron.schedule && (
                <EmptyState
                  title="Nothing to explain yet"
                  description="Enter a five-field cron expression on the left."
                />
              )}
              {!cron.error && cron.schedule && (
                <>
                  <div className="border-2 border-ink bg-accent-yellow px-4 py-3">
                    <p className="text-sm leading-relaxed">{cron.explanation}</p>
                  </div>
                  <StatRow>
                    <StatBox label="Fields" value={cron.schedule.fields.length} tone="blue" />
                    <StatBox label="Minutes" value={cron.schedule.minute.values.size} tone="yellow" />
                    <StatBox label="Hours" value={cron.schedule.hour.values.size} tone="mint" />
                    <StatBox label="Days" value={cron.schedule.dayOfWeek.values.size} />
                  </StatRow>
                  <Panel title="Next five runs">
                    <ol className="flex flex-col gap-2 text-sm">
                      {cron.runs.map((run, index) => (
                        <li key={run.getTime()} className="flex flex-col">
                          <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                            Run {index + 1}
                          </span>
                          <span className="font-mono text-[13px]">{run.toLocaleString()}</span>
                          <span className="text-xs text-ink-400">{run.toISOString()}</span>
                        </li>
                      ))}
                    </ol>
                    {cron.runs.length === 0 && (
                      <p className="text-sm text-ink-600">
                        This schedule has no upcoming runs in the next five years.
                      </p>
                    )}
                  </Panel>
                  <ToolOutput
                    value={cron.schedule.fields.join(' ')}
                    emptyMessage="Enter a cron expression on the left."
                  />
                </>
              )}
            </>
          }
        />
      )

    case 'subnet-calculator': {
      const info = subnetInfo.value
      return (
        <ToolShell
          inputTitle="Network"
          outputTitle="Details"
          input={
            <>
              <ToolInput
                label="IPv4 address with prefix"
                id="subnet-calculator-input"
                value={subnet}
                onChange={setSubnet}
                placeholder="192.168.1.0/24"
                hint="The prefix length defaults to /32 when it is left out."
              />
              <ResetButton onClick={() => setSubnet('')} />
            </>
          }
          output={
            <>
              {subnetInfo.error && <ToolError title="Invalid address" message={subnetInfo.error} />}
              {!subnetInfo.error && !info && (
                <EmptyState
                  title="Nothing to calculate yet"
                  description="Enter an IPv4 address on the left."
                />
              )}
              {!subnetInfo.error && info && (
                <>
                  <StatRow>
                    <StatBox label="Prefix" value={`/${info.cidr}`} tone="blue" />
                    <StatBox label="Usable hosts" value={info.usableHosts.toLocaleString()} tone="mint" />
                    <StatBox
                      label="Total addresses"
                      value={info.totalAddresses.toLocaleString()}
                      tone="yellow"
                    />
                    <StatBox label="Scope" value={info.isPrivate ? 'Private' : 'Public'} />
                  </StatRow>
                  <Panel title="Addresses">
                    <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                      {[
                        ['Network address', info.network],
                        ['Broadcast address', info.broadcast],
                        ['First usable host', info.firstHost],
                        ['Last usable host', info.lastHost],
                        ['Netmask', info.netmask],
                        ['Wildcard mask', info.wildcard],
                      ].map(([label, value]) => (
                        <div key={label} className="min-w-0">
                          <dt className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                            {label}
                          </dt>
                          <dd className="font-mono text-[13px] break-all">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </Panel>
                  <Panel title="Binary">
                    <ul className="flex flex-col gap-1 font-mono text-xs">
                      <li>Address: {info.binaryAddress}</li>
                      <li>Netmask: {info.binaryNetmask}</li>
                      <li>Network: {info.binaryNetwork}</li>
                      <li>Broadcast: {info.binaryBroadcast}</li>
                    </ul>
                  </Panel>
                  <ToolOutput
                    value={[
                      `Network: ${info.network}/${info.cidr}`,
                      `Broadcast: ${info.broadcast}`,
                      `First host: ${info.firstHost}`,
                      `Last host: ${info.lastHost}`,
                      `Netmask: ${info.netmask}`,
                      `Wildcard: ${info.wildcard}`,
                      `Total addresses: ${info.totalAddresses}`,
                      `Usable hosts: ${info.usableHosts}`,
                    ].join('\n')}
                    downloadName="subnet.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Enter an address on the left."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    case 'chmod-calculator': {
      const info = chmod.value
      const rows = info
        ? [
            ['Owner (user)', info.userLetters, info.user],
            ['Group', info.groupLetters, info.group],
            ['Others', info.otherLetters, info.other],
          ]
        : []
      return (
        <ToolShell
          inputTitle="Permissions"
          outputTitle="Breakdown"
          input={
            <>
              <ToolInput
                label={chmodMode === 'numeric' ? 'Numeric mode' : 'Symbolic mode'}
                id="chmod-calculator-input"
                value={chmodInput}
                onChange={setChmodInput}
                placeholder={chmodMode === 'numeric' ? '755' : 'rwxr-xr-x'}
                hint={
                  chmodMode === 'numeric'
                    ? 'Octal digits from 0 to 7, for example 644 or 4755.'
                    : 'Nine characters, for example rwxr-xr-x.'
                }
              />
              <ToolSelect
                label="Mode format"
                id="chmod-calculator-mode"
                value={chmodMode}
                onChange={(value) => {
                  const next = value === 'symbolic' ? 'symbolic' : 'numeric'
                  setChmodMode(next)
                  setChmodInput(next === 'numeric' ? '755' : 'rwxr-xr-x')
                }}
                options={[
                  { value: 'numeric', label: 'Numeric (octal)' },
                  { value: 'symbolic', label: 'Symbolic (rwx)' },
                ]}
              />
              <div>
                <p className="label">Presets</p>
                <div className="flex flex-wrap gap-2">
                  {CHMOD_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="chip border-ink bg-card text-ink hover:bg-accent-yellow"
                      onClick={() => {
                        setChmodMode('numeric')
                        setChmodInput(preset)
                      }}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <ResetButton onClick={() => { setChmodMode('numeric'); setChmodInput('755') }} />
            </>
          }
          output={
            <>
              {chmod.error && <ToolError title="Invalid mode" message={chmod.error} />}
              {!chmod.error && !info && (
                <EmptyState
                  title="Nothing to break down yet"
                  description="Enter a permission mode on the left."
                />
              )}
              {!chmod.error && info && (
                <>
                  <StatRow>
                    <StatBox label="Numeric" value={info.numeric} tone="blue" />
                    <StatBox label="Symbolic" value={info.symbolic} tone="mint" />
                    <StatBox label="Owner" value={info.userLetters} tone="yellow" />
                    <StatBox label="Group" value={info.groupLetters} />
                  </StatRow>
                  <Panel title="Who can do what">
                    <ul className="flex flex-col gap-3">
                      {rows.map(([label, letters, triple]) => {
                        const item = triple as { read: boolean; write: boolean; execute: boolean }
                        return (
                          <li key={label as string} className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                                {label as string}
                              </span>
                              <span className="chip chip-yellow">{letters as string}</span>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <span className={`chip ${item.read ? 'chip-mint' : ''}`}>
                                {item.read ? 'Read' : 'No read'}
                              </span>
                              <span className={`chip ${item.write ? 'chip-mint' : ''}`}>
                                {item.write ? 'Write' : 'No write'}
                              </span>
                              <span className={`chip ${item.execute ? 'chip-mint' : ''}`}>
                                {item.execute ? 'Execute' : 'No execute'}
                              </span>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                    <p className="mt-3 text-sm text-ink-600">{info.description}</p>
                  </Panel>
                  <ToolOutput
                    value={`${info.numeric}\n${info.symbolic}\n${info.description}`}
                    downloadName="chmod.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Enter a mode on the left."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    default:
      return (
        <ToolShell
          input={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
          output={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
        />
      )
  }
}
