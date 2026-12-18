import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  DATA_RATE_UNITS,
  FILE_SIZE_UNITS,
  convertRate,
  fileSizeInBytes,
  formatDuration,
  formatNumber,
  parseNumeric,
  transferSeconds,
} from './lib'
import { Field, LiveRegion, Note, ResultTable, Select } from './ui'

const DEFAULTS = {
  size: '1',
  sizeUnit: 'gb',
  downSpeed: '100',
  downUnit: 'mbps',
  upSpeed: '20',
  upUnit: 'mbps',
  overhead: '5',
  latency: '0.5',
}

/**
 * Download / upload time calculator.
 *
 * Works out how long a file takes to move over a link, in both directions,
 * allowing for protocol overhead and the one-off cost of opening a
 * connection.
 */
export default function DownloadTimeCalculator({ tool }: ToolComponentProps) {
  const [size, setSize] = useState(DEFAULTS.size)
  const [sizeUnit, setSizeUnit] = useState(DEFAULTS.sizeUnit)
  const [downSpeed, setDownSpeed] = useState(DEFAULTS.downSpeed)
  const [downUnit, setDownUnit] = useState(DEFAULTS.downUnit)
  const [upSpeed, setUpSpeed] = useState(DEFAULTS.upSpeed)
  const [upUnit, setUpUnit] = useState(DEFAULTS.upUnit)
  const [overhead, setOverhead] = useState(DEFAULTS.overhead)
  const [latency, setLatency] = useState(DEFAULTS.latency)

  const result = useMemo(() => {
    const sizeValue = parseNumeric(size)
    const downValue = parseNumeric(downSpeed)
    const upValue = parseNumeric(upSpeed)
    const overheadValue = parseNumeric(overhead)
    const latencyValue = parseNumeric(latency)

    if (sizeValue === null || sizeValue < 0) {
      return { ok: false as const, error: 'Enter a file size of zero or more.' }
    }
    if (downValue === null || downValue <= 0) {
      return { ok: false as const, error: 'Enter a download speed greater than zero.' }
    }
    if (upValue === null || upValue <= 0) {
      return { ok: false as const, error: 'Enter an upload speed greater than zero.' }
    }
    if (overheadValue === null || overheadValue < 0 || overheadValue >= 100) {
      return { ok: false as const, error: 'Enter an overhead between 0 and 99 percent.' }
    }
    if (latencyValue === null || latencyValue < 0) {
      return { ok: false as const, error: 'Enter a connection delay of zero seconds or more.' }
    }

    const bytes = fileSizeInBytes(sizeValue, sizeUnit)
    const downBitsPerSecond = convertRate(downValue, downUnit, 'bps')
    const upBitsPerSecond = convertRate(upValue, upUnit, 'bps')

    const downloadSeconds = transferSeconds(bytes, downBitsPerSecond, overheadValue, latencyValue)
    const uploadSeconds = transferSeconds(bytes, upBitsPerSecond, overheadValue, latencyValue)

    const effectiveDown = downBitsPerSecond * (1 - overheadValue / 100)
    const effectiveUp = upBitsPerSecond * (1 - overheadValue / 100)

    const sizes = [
      { label: '100 MB', bytes: 100e6 },
      { label: '500 MB', bytes: 500e6 },
      { label: '1 GB', bytes: 1e9 },
      { label: '10 GB', bytes: 10e9 },
    ].map((entry) => ({
      label: entry.label,
      download: formatDuration(transferSeconds(entry.bytes, downBitsPerSecond, overheadValue, latencyValue)),
      upload: formatDuration(transferSeconds(entry.bytes, upBitsPerSecond, overheadValue, latencyValue)),
    }))

    const summary = [
      `File size: ${formatNumber(sizeValue)} ${FILE_SIZE_UNITS.find((u) => u.id === sizeUnit)?.symbol ?? ''}`,
      `Download at ${formatNumber(downValue)} ${DATA_RATE_UNITS.find((u) => u.id === downUnit)?.symbol ?? ''}: ${formatDuration(downloadSeconds)}`,
      `Upload at ${formatNumber(upValue)} ${DATA_RATE_UNITS.find((u) => u.id === upUnit)?.symbol ?? ''}: ${formatDuration(uploadSeconds)}`,
      `Overhead: ${formatNumber(overheadValue)}% plus ${formatNumber(latencyValue)} s of connection setup`,
    ].join('\n')

    return {
      ok: true as const,
      error: null,
      bytes,
      downloadSeconds,
      uploadSeconds,
      downBitsPerSecond,
      upBitsPerSecond,
      effectiveDown,
      effectiveUp,
      sizes,
      summary,
      overheadValue,
      latencyValue,
      oneGigabyteSeconds: transferSeconds(1e9, downBitsPerSecond, overheadValue, latencyValue),
    }
  }, [size, sizeUnit, downSpeed, downUnit, upSpeed, upUnit, overhead, latency])

  const reset = () => {
    setSize(DEFAULTS.size)
    setSizeUnit(DEFAULTS.sizeUnit)
    setDownSpeed(DEFAULTS.downSpeed)
    setDownUnit(DEFAULTS.downUnit)
    setUpSpeed(DEFAULTS.upSpeed)
    setUpUnit(DEFAULTS.upUnit)
    setOverhead(DEFAULTS.overhead)
    setLatency(DEFAULTS.latency)
  }

  return (
    <ToolShell
      inputTitle="File and connection"
      outputTitle={tool.name}
      input={
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="File size"
              value={size}
              onChange={setSize}
              type="number"
              step="any"
              inputMode="decimal"
            />
            <Select
              label="Size unit"
              value={sizeUnit}
              onChange={setSizeUnit}
              options={FILE_SIZE_UNITS.map((unit) => ({ value: unit.id, label: unit.label }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Download speed"
              value={downSpeed}
              onChange={setDownSpeed}
              type="number"
              step="any"
              inputMode="decimal"
            />
            <Select
              label="Download rate unit"
              value={downUnit}
              onChange={setDownUnit}
              options={DATA_RATE_UNITS.map((unit) => ({ value: unit.id, label: unit.label }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Upload speed"
              value={upSpeed}
              onChange={setUpSpeed}
              type="number"
              step="any"
              inputMode="decimal"
            />
            <Select
              label="Upload rate unit"
              value={upUnit}
              onChange={setUpUnit}
              options={DATA_RATE_UNITS.map((unit) => ({ value: unit.id, label: unit.label }))}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Protocol overhead (%)"
              value={overhead}
              onChange={setOverhead}
              type="number"
              step="any"
              inputMode="decimal"
              hint="Headers, acknowledgements and retries."
            />
            <Field
              label="Connection setup (seconds)"
              value={latency}
              onChange={setLatency}
              type="number"
              step="any"
              inputMode="decimal"
              hint="DNS, TLS and the first round trip."
            />
          </div>

          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
        </div>
      }
      output={
        <LiveRegion>
          {!result.ok ? (
            <ErrorState
              title="Check the inputs"
              message={result.error}
              onRetry={reset}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Download time"
                  tone="yellow"
                  value={formatDuration(result.downloadSeconds)}
                  hint={`${formatNumber(result.effectiveDown / 1e6, 6)} Mbit/s effective`}
                />
                <StatBox
                  label="Upload time"
                  tone="blue"
                  value={formatDuration(result.uploadSeconds)}
                  hint={`${formatNumber(result.effectiveUp / 1e6, 6)} Mbit/s effective`}
                />
                <StatBox
                  label="Overhead cost"
                  tone="coral"
                  value={formatDuration(
                    result.downloadSeconds - result.bytes * 8 / result.downBitsPerSecond,
                  )}
                  hint="time lost to overhead and setup"
                />
                <StatBox
                  label="Transfer size"
                  tone="mint"
                  value={`${formatNumber(result.bytes / 1e9, 6)} GB`}
                  hint={`${formatNumber(result.bytes)} bytes`}
                />
              </StatRow>

              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={result.summary} label="Copy summary" size="sm" />
              </div>

              <div className="min-w-0">
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Other file sizes on this connection
                </h3>
                <ResultTable
                  head={['File size', 'Download', 'Upload']}
                  rows={result.sizes.map((row) => [row.label, row.download, row.upload])}
                  align={['left', 'right', 'right']}
                />
              </div>

              <Note tone="blue">
                The speed you see advertised is the raw link rate, so the real transfer is
                slower. This tool removes {formatNumber(result.overheadValue)}% for protocol
                overhead and adds {formatNumber(result.latencyValue)} s for setting the
                connection up. At these settings a 1 GB download takes{' '}
                {formatDuration(result.oneGigabyteSeconds)}.
              </Note>
            </>
          )}
        </LiveRegion>
      }
    />
  )
}
