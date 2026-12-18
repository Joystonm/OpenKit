import { useState } from 'react'
import type { ToolComponentProps } from '@/types/tool'
import { DATA_RATE_UNITS, convertRate, formatNumber } from './lib'
import { Note, ResultTable, UnitConverterView } from './ui'

/**
 * Data rate converter.
 *
 * Bit rates and the byte rates they correspond to. Decimal units (k, M, G)
 * use powers of 1000 the way network speeds are quoted; binary units (Ki, Mi,
 * Gi) use powers of 1024.
 */
export default function DataRateConverter({ tool }: ToolComponentProps) {
  const [value, setValue] = useState('100')
  const [fromId, setFromId] = useState('mbps')
  const [toId, setToId] = useState('MBps')

  const reset = () => {
    setValue('100')
    setFromId('mbps')
    setToId('MBps')
  }

  return (
    <UnitConverterView
      units={DATA_RATE_UNITS.map((unit) => ({
        id: unit.id,
        label: `${unit.label} (${unit.symbol})`,
        symbol: unit.symbol,
        hint: unit.kind === 'bits' ? 'Bits per second' : 'Bytes per second',
      }))}
      value={value}
      fromId={fromId}
      toId={toId}
      onValueChange={setValue}
      onFromChange={setFromId}
      onToChange={setToId}
      onReset={reset}
      convert={convertRate}
      format={(result) => formatNumber(result, 12)}
      inputTitle="Transfer rate"
      outputTitle={tool.name}
      valueLabel="Rate to convert"
      extraOutput={
        <div className="min-w-0">
          <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
            Common connection speeds
          </h3>
          <ResultTable
            head={['Connection', 'Mbit/s', 'MB/s', 'Time for 1 GB']}
            rows={[
              { label: 'DSL', mbps: 20 },
              { label: 'Fibre 100', mbps: 100 },
              { label: 'Fibre 500', mbps: 500 },
              { label: 'Gigabit Ethernet', mbps: 1000 },
              { label: '10 Gigabit Ethernet', mbps: 10000 },
            ].map((row) => [
              row.label,
              formatNumber(row.mbps, 8),
              formatNumber(convertRate(row.mbps, 'mbps', 'MBps'), 8),
              `${formatNumber((8e9 / row.mbps), 6)} s`,
            ])}
            align={['left', 'right', 'right', 'right']}
          />
          <p className="hint mt-2">
            The download time column assumes a perfect link with no protocol overhead.
          </p>
        </div>
      }
      note={
        <Note tone="yellow">
          <strong>Bits are not bytes.</strong> A byte is eight bits, so 100 Mbit/s is only
          12.5 MB/s in theory — and less in practice once protocol overhead is removed.
          This is a rate converter; the matching tool for file sizes is the data size
          converter in the main converter category.
        </Note>
      }
    />
  )
}
