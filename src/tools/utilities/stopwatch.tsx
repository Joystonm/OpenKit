import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'

function formatStopwatch(ms: number): string {
  const totalCentis = Math.floor(ms / 10)
  const centis = totalCentis % 100
  const totalSeconds = Math.floor(totalCentis / 100)
  const seconds = totalSeconds % 60
  const minutes = Math.floor(totalSeconds / 60) % 60
  const hours = Math.floor(totalSeconds / 3600)
  const pad = (n: number) => String(n).padStart(2, '0')
  if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(centis)}`
  return `${pad(minutes)}:${pad(seconds)}.${pad(centis)}`
}

/** Stopwatch — start, pause, resume, lap and reset with a live readout. */
export default function StopwatchTool(_props: ToolComponentProps) {
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [laps, setLaps] = useState<{ lap: number; split: number; total: number }[]>([])
  const startedAtRef = useRef<number | null>(null)
  const accumulatedRef = useRef(0)

  useEffect(() => {
    if (!running) return
    let frame = 0
    const tick = () => {
      const base = startedAtRef.current === null ? 0 : performance.now() - startedAtRef.current
      setElapsed(accumulatedRef.current + base)
      frame = window.setTimeout(tick, 31)
    }
    frame = window.setTimeout(tick, 0)
    return () => window.clearTimeout(frame)
  }, [running])

  const start = useCallback(() => {
    startedAtRef.current = performance.now()
    setRunning(true)
  }, [])

  const pause = useCallback(() => {
    if (startedAtRef.current !== null) {
      accumulatedRef.current += performance.now() - startedAtRef.current
      startedAtRef.current = null
    }
    setRunning(false)
    setElapsed(accumulatedRef.current)
  }, [])

  const reset = useCallback(() => {
    startedAtRef.current = null
    accumulatedRef.current = 0
    setElapsed(0)
    setLaps([])
    setRunning(false)
  }, [])

  const lap = useCallback(() => {
    const base = startedAtRef.current === null ? 0 : performance.now() - startedAtRef.current
    const total = accumulatedRef.current + base
    const previous = laps.length ? laps[laps.length - 1].total : 0
    setLaps((current) => [
      ...current,
      { lap: current.length + 1, split: total - previous, total },
    ])
  }, [laps])

  return (
    <ToolShell
      inputTitle="Controls"
      outputTitle="Elapsed time"
      input={
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="primary" onClick={pause}>
                Pause
              </Button>
            ) : (
              <Button variant="primary" onClick={start}>
                {elapsed > 0 ? 'Resume' : 'Start'}
              </Button>
            )}
            <Button variant="secondary" onClick={lap} disabled={elapsed === 0}>
              Lap
            </Button>
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>

          <p className="hint">
            The stopwatch uses the browser&apos;s high-resolution timer, so the
            reading keeps its precision even when the tab is busy.
          </p>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          <div className="border-2 border-ink bg-accent-yellow px-4 py-6 text-center">
            <div className="font-mono text-4xl font-bold tabular-nums">
              {formatStopwatch(elapsed)}
            </div>
            <div className="mt-1 text-xs uppercase tracking-widest text-ink-600">
              {running ? 'running' : elapsed > 0 ? 'paused' : 'ready'}
            </div>
          </div>

          <StatRow>
            <StatBox label="Laps" tone="mint" value={laps.length} />
            <StatBox
              label="Last lap"
              value={laps.length ? formatStopwatch(laps[laps.length - 1].split) : '—'}
              hint="Time since the previous lap"
            />
            <StatBox
              label="Fastest lap"
              value={
                laps.length
                  ? formatStopwatch(Math.min(...laps.map((l) => l.split)))
                  : '—'
              }
            />
            <StatBox
              label="Total"
              value={formatStopwatch(elapsed)}
            />
          </StatRow>

          {laps.length === 0 ? (
            <div className="flex min-h-[120px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Lap times will be listed here.
            </div>
          ) : (
            <div className="max-h-[320px] overflow-auto border-2 border-ink">
              <table className="w-full border-collapse text-sm">
                <thead className="sticky top-0">
                  <tr>
                    <th className="border-b-2 border-ink bg-paper px-2 py-1 text-left font-display text-xs uppercase">
                      Lap
                    </th>
                    <th className="border-b-2 border-ink bg-paper px-2 py-1 text-right font-display text-xs uppercase">
                      Split
                    </th>
                    <th className="border-b-2 border-ink bg-paper px-2 py-1 text-right font-display text-xs uppercase">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {laps.map((entry) => (
                    <tr key={entry.lap}>
                      <td className="border-b border-ink-200 px-2 py-1 font-mono">
                        {entry.lap}
                      </td>
                      <td className="border-b border-ink-200 px-2 py-1 text-right font-mono">
                        {formatStopwatch(entry.split)}
                      </td>
                      <td className="border-b border-ink-200 px-2 py-1 text-right font-mono">
                        {formatStopwatch(entry.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      }
    />
  )
}
