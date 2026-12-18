import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField } from './ui'
import { playCompleteChime } from './audio'
import { useStoredState } from './storage'

type Phase = 'work' | 'short' | 'long'

const PHASE_LABELS: Record<Phase, string> = {
  work: 'Focus',
  short: 'Short break',
  long: 'Long break',
}

const STORAGE_KEY = 'openkit.pomodoro.settings'

interface Settings {
  work: number
  short: number
  long: number
  longEvery: number
  autoStart: boolean
  sound: boolean
}

const DEFAULTS: Settings = {
  work: 25,
  short: 5,
  long: 15,
  longEvery: 4,
  autoStart: false,
  sound: true,
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

/**
 * A Pomodoro timer: configurable work and break lengths, a session counter,
 * a drawn progress ring and a synthesised chime when a phase ends.
 */
export default function PomodoroTimerTool(_props: ToolComponentProps) {
  const [settings, setSettings] = useStoredState<Settings>(STORAGE_KEY, DEFAULTS)
  const [phase, setPhase] = useState<Phase>('work')
  const [remaining, setRemaining] = useState(DEFAULTS.work * 60)
  const [running, setRunning] = useState(false)
  const [completed, setCompleted] = useState(0)
  const [rounds, setRounds] = useState(0)

  const phaseSeconds = useMemo(() => {
    if (phase === 'work') return settings.work * 60
    if (phase === 'short') return settings.short * 60
    return settings.long * 60
  }, [phase, settings])

  const total = Math.max(1, phaseSeconds)
  const progress = useMemo(() => Math.min(1, Math.max(0, (total - remaining) / total)), [total, remaining])

  // Keep the clock in step with the phase length whenever the settings change —
  // but never when the timer is merely paused, or pausing would wipe the
  // remaining time.
  const lastPhaseSeconds = useRef(phaseSeconds)
  useEffect(() => {
    if (lastPhaseSeconds.current === phaseSeconds) return
    lastPhaseSeconds.current = phaseSeconds
    if (!running) setRemaining(phaseSeconds)
  }, [phaseSeconds, running])

  const finishPhase = useCallback(() => {
    setRunning(false)
    setRemaining(0)
    if (settings.sound) playCompleteChime()

    if (phase === 'work') {
      const nextRound = rounds + 1
      setRounds(nextRound)
      setCompleted((c) => c + 1)
      const isLong = nextRound % Math.max(1, settings.longEvery) === 0
      const nextPhase: Phase = isLong ? 'long' : 'short'
      setPhase(nextPhase)
      setRemaining((isLong ? settings.long : settings.short) * 60)
      if (settings.autoStart) {
        setRunning(true)
      }
    } else {
      setPhase('work')
      setRemaining(settings.work * 60)
      if (settings.autoStart) {
        setRunning(true)
      }
    }
  }, [phase, rounds, settings, ])

  // The countdown tick.
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setRemaining((prev) => (prev <= 0 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(id)
  }, [running])

  // When the clock reaches zero, roll over to the next phase. This lives in
  // an effect rather than inside the state updater so that it can never run
  // twice for the same tick.
  useEffect(() => {
    if (!running || remaining > 0) return
    finishPhase()
  }, [running, remaining, finishPhase])

  const start = () => {
    if (remaining <= 0) setRemaining(phaseSeconds)
    setRunning(true)
  }

  const pause = () => {
    setRunning(false)
  }

  const reset = () => {
    setRunning(false)
    setPhase('work')
    setRemaining(settings.work * 60)
    setCompleted(0)
    setRounds(0)
  }

  const updateSetting = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((prev) => ({ ...prev, [key]: value }))

  const radius = 78
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - progress)

  return (
    <ToolShell
      inputTitle="Timer settings"
      outputTitle="Session"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="Focus length"
            htmlFor="pom-work"
            min={1}
            max={90}
            value={settings.work}
            onChange={(v) => updateSetting('work', v)}
            suffix=" min"
          />
          <RangeField
            label="Short break"
            htmlFor="pom-short"
            min={1}
            max={30}
            value={settings.short}
            onChange={(v) => updateSetting('short', v)}
            suffix=" min"
          />
          <RangeField
            label="Long break"
            htmlFor="pom-long"
            min={1}
            max={60}
            value={settings.long}
            onChange={(v) => updateSetting('long', v)}
            suffix=" min"
          />
          <RangeField
            label="Long break every"
            htmlFor="pom-every"
            min={2}
            max={8}
            value={settings.longEvery}
            onChange={(v) => updateSetting('longEvery', v)}
            suffix=" rounds"
          />

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wide">
              <input
                type="checkbox"
                checked={settings.autoStart}
                onChange={(e) => updateSetting('autoStart', e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#171717]"
              />
              Auto-start next phase
            </label>
            <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wide">
              <input
                type="checkbox"
                checked={settings.sound}
                onChange={(e) => updateSetting('sound', e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#171717]"
              />
              Chime when a phase ends
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={reset}>
              Reset session
            </Button>
          </div>

          <p className="hint">
            Your settings are saved in this browser only — nothing is sent anywhere.
          </p>
        </>
      }
      output={
        <>
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <svg width="200" height="200" viewBox="0 0 200 200" role="img" aria-label={`${formatClock(remaining)} remaining`}>
                <circle cx="100" cy="100" r={radius} fill="none" stroke="#D9D5CB" strokeWidth="14" />
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke="#171717"
                  strokeWidth="14"
                  strokeLinecap="butt"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 100 100)"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-4xl font-bold tabular-nums">
                  {formatClock(remaining)}
                </span>
                <span className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-600">
                  {PHASE_LABELS[phase]}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {running ? (
                <Button variant="secondary" onClick={pause}>
                  Pause
                </Button>
              ) : (
                <Button variant="primary" onClick={start}>
                  Start
                </Button>
              )}
              <Button variant="danger" onClick={reset}>
                Reset
              </Button>
            </div>
          </div>

          <StatRow>
            <StatBox label="Sessions done" value={completed} tone="yellow" />
            <StatBox label="Rounds" value={rounds} tone="blue" />
            <StatBox
              label="Next long break"
              value={`in ${Math.max(1, settings.longEvery - (rounds % settings.longEvery))} round${
                Math.max(1, settings.longEvery - (rounds % settings.longEvery)) === 1 ? '' : 's'
              }`}
              tone="coral"
            />
            <StatBox label="Focus time" value={`${completed * settings.work} min`} tone="mint" />
          </StatRow>

          <p className="hint">
            The chime is synthesised with the Web Audio API — no sound files are loaded. If you
            do not hear it, check that the tab is not muted.
          </p>
        </>
      }
    />
  )
}
