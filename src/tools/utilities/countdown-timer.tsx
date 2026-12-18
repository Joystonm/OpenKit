import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { parseNumber } from './format'
import type { ToolComponentProps } from '@/types/tool'

const PRESETS = [
  { label: '30 seconds', seconds: 30 },
  { label: '1 minute', seconds: 60 },
  { label: '5 minutes', seconds: 300 },
  { label: '10 minutes', seconds: 600 },
  { label: '15 minutes', seconds: 900 },
  { label: '25 minutes', seconds: 1500 },
]

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
  return `${pad(minutes)}:${pad(seconds)}`
}

/**
 * Countdown Timer — presets or a custom duration with a Web Audio chime when
 * the time runs out.
 */
export default function CountdownTimerTool(_props: ToolComponentProps) {
  const [minutes, setMinutes] = useState<string>('5')
  const [seconds, setSeconds] = useState<string>('0')
  const [remaining, setRemaining] = useState(0)
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const endAtRef = useRef<number | null>(null)

  const playChime = useCallback(() => {
    try {
      const legacy = (
        window as unknown as { webkitAudioContext?: typeof AudioContext }
      ).webkitAudioContext
      const Ctor: typeof AudioContext | undefined =
        typeof window.AudioContext === 'function' ? window.AudioContext : legacy
      if (!Ctor) return
      if (!audioContextRef.current) audioContextRef.current = new Ctor()
      const ctx = audioContextRef.current
      if (ctx.state === 'suspended') void ctx.resume()

      const notes = [523.25, 659.25, 783.99]
      notes.forEach((frequency, index) => {
        const start = ctx.currentTime + index * 0.28
        const oscillator = ctx.createOscillator()
        const gain = ctx.createGain()
        oscillator.type = 'triangle'
        oscillator.frequency.setValueAtTime(frequency, start)
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(0.25, start + 0.03)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32)
        oscillator.connect(gain)
        gain.connect(ctx.destination)
        oscillator.start(start)
        oscillator.stop(start + 0.36)
      })
    } catch {
      /* audio is a nicety — the countdown still works without it */
    }
  }, [])

  useEffect(() => {
    if (!running) return
    const tick = () => {
      if (endAtRef.current === null) return
      const left = endAtRef.current - Date.now()
      if (left <= 0) {
        endAtRef.current = null
        setRemaining(0)
        setRunning(false)
        setFinished(true)
        playChime()
        return
      }
      setRemaining(left)
    }
    const id = window.setInterval(tick, 100)
    tick()
    return () => window.clearInterval(id)
  }, [playChime, running])

  const totalMs = totalDuration(minutes, seconds)

  /** Start the timer, or pick up where a paused run left off. */
  const start = () => {
    const isResume = remaining > 0 && remaining < totalMs
    const duration = isResume ? remaining : totalMs
    if (duration <= 0) {
      setError('Set a duration of at least one second.')
      return
    }
    endAtRef.current = Date.now() + duration
    setRemaining(duration)
    setRunning(true)
    setFinished(false)
    setError(null)
  }

  const pause = () => {
    setRunning(false)
    endAtRef.current = null
  }

  const reset = () => {
    setRunning(false)
    setFinished(false)
    endAtRef.current = null
    setRemaining(totalMs)
    setError(null)
  }

  const applyPreset = (total: number) => {
    setMinutes(String(Math.floor(total / 60)))
    setSeconds(String(total % 60))
    setRunning(false)
    setFinished(false)
    endAtRef.current = null
    setRemaining(total * 1000)
    setError(null)
  }

  return (
    <ToolShell
      inputTitle="Duration"
      outputTitle="Countdown"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <span className="label">Presets</span>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.seconds}
                  type="button"
                  className="chip chip-blue"
                  onClick={() => applyPreset(preset.seconds)}
                  aria-label={`Set the timer to ${preset.label}`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="cd-minutes">
                Minutes
              </label>
              <input
                id="cd-minutes"
                className="input font-mono"
                inputMode="numeric"
                value={minutes}
                onChange={(e) => {
                  const value = e.target.value
                  setMinutes(value)
                  setFinished(false)
                  setRunning(false)
                  endAtRef.current = null
                  setRemaining(totalDuration(value, seconds))
                }}
              />
            </div>
            <div>
              <label className="label" htmlFor="cd-seconds">
                Seconds
              </label>
              <input
                id="cd-seconds"
                className="input font-mono"
                inputMode="numeric"
                value={seconds}
                onChange={(e) => {
                  const value = e.target.value
                  setSeconds(value)
                  setFinished(false)
                  setRunning(false)
                  endAtRef.current = null
                  setRemaining(totalDuration(minutes, value))
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {running ? (
              <Button variant="primary" onClick={pause}>
                Pause
              </Button>
            ) : (
              <Button variant="primary" onClick={start}>
                {remaining > 0 && remaining < totalMs ? 'Resume' : 'Start'}
              </Button>
            )}
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>

          <p className="hint">
            The chime is synthesised with the Web Audio API, so it plays without
            any sound file and without sending anything anywhere.
          </p>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {error ? (
            <ErrorState title="Cannot start" message={error} onRetry={start} />
          ) : (
            <>
              <div
                className={`border-2 border-ink px-4 py-6 text-center ${
                  finished ? 'bg-accent-coral' : running ? 'bg-accent-yellow' : 'bg-card'
                }`}
              >
                <div className="font-mono text-5xl font-bold tabular-nums">
                  {formatCountdown(remaining)}
                </div>
                <div className="mt-1 text-xs uppercase tracking-widest text-ink-600">
                  {finished ? 'time is up' : running ? 'counting down' : 'ready'}
                </div>
              </div>

              <StatRow>
                <StatBox label="Duration" value={formatCountdown(totalMs)} />
                <StatBox
                  label="State"
                  tone={finished ? 'coral' : running ? 'yellow' : 'neutral'}
                  value={
                    finished
                      ? 'Finished'
                      : running
                        ? 'Running'
                        : remaining > 0 && remaining < totalMs
                          ? 'Paused'
                          : 'Ready'
                  }
                />
                <StatBox
                  label="Total seconds"
                  tone="mint"
                  value={Math.round(totalMs / 1000)}
                />
                <StatBox
                  label="Sound"
                  value="Web Audio chime"
                  hint="Three notes when the timer ends"
                />
              </StatRow>
            </>
          )}
        </div>
      }
    />
  )
}

/** The configured duration in milliseconds. */
function totalDuration(minutes: string, seconds: string): number {
  const m = parseNumber(minutes) ?? 0
  const s = parseNumber(seconds) ?? 0
  const safeMinutes = Math.max(0, Math.floor(m))
  const safeSeconds = Math.max(0, Math.floor(s))
  return (safeMinutes * 60 + safeSeconds) * 1000
}
