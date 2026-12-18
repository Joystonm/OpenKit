import { useCallback, useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField } from './ui'
import { playTickChime } from './audio'

type PermissionState = 'default' | 'granted' | 'denied' | 'unsupported'

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

/**
 * A single-shot focus countdown. Requests (with a clear explanation) browser
 * notification permission and plays a synthesised tone when time is up.
 */
export default function FocusTimerTool(_props: ToolComponentProps) {
  const [minutes, setMinutes] = useState(25)
  const [remaining, setRemaining] = useState(25 * 60)
  const [running, setRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const [permission, setPermission] = useState<PermissionState>('default')
  const [soundOn, setSoundOn] = useState(true)

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported')
      return
    }
    setPermission(Notification.permission as PermissionState)
  }, [])

  const total = useMemo(() => Math.max(1, minutes * 60), [minutes])
  const progress = useMemo(
    () => Math.min(1, Math.max(0, (total - remaining) / total)),
    [total, remaining],
  )

  const finish = useCallback(() => {
    setRunning(false)
    setRemaining(0)
    setFinished(true)
    if (soundOn) playTickChime()
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Focus session complete', {
          body: 'Your focus timer has finished. Take a short break.',
        })
      } catch {
        // Some browsers block programmatic notifications outside a user gesture.
      }
    }
  }, [soundOn])

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setRemaining((prev) => (prev <= 0 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(id)
  }, [running])

  // Finish once the clock reaches zero. Kept in an effect so that a single
  // tick can never fire the completion twice.
  useEffect(() => {
    if (!running || remaining > 0) return
    finish()
  }, [running, remaining, finish])

  const requestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported')
      return
    }
    try {
      const result = await Notification.requestPermission()
      setPermission(result as PermissionState)
    } catch {
      setPermission('denied')
    }
  }

  const start = () => {
    setFinished(false)
    if (remaining <= 0) setRemaining(total)
    setRunning(true)
  }

  const pause = () => {
    setRunning(false)
  }

  const reset = () => {
    setRunning(false)
    setFinished(false)
    setRemaining(minutes * 60)
  }

  const setDuration = (value: number) => {
    setMinutes(value)
    if (!running) {
      setRemaining(value * 60)
      setFinished(false)
    }
  }

  const radius = 78
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - progress)

  const permissionNote: Record<PermissionState, { text: string; tone: string }> = {
    default: {
      text: 'Notifications have not been requested yet. Click “Enable notifications” to get a desktop alert when the timer ends.',
      tone: 'bg-accent-yellow',
    },
    granted: {
      text: 'Notifications are enabled. You will get a desktop alert when the timer reaches zero.',
      tone: 'bg-accent-mint',
    },
    denied: {
      text: 'Notifications are blocked for this site. You can re-enable them in your browser site settings — the completion tone still plays.',
      tone: 'bg-accent-coral/40',
    },
    unsupported: {
      text: 'This browser does not support desktop notifications. The completion tone will still play.',
      tone: 'bg-paper',
    },
  }

  return (
    <ToolShell
      inputTitle="Focus session"
      outputTitle="Countdown"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="Duration"
            htmlFor="ft-duration"
            min={1}
            max={180}
            value={minutes}
            onChange={setDuration}
            suffix=" min"
          />

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wide">
              <input
                type="checkbox"
                checked={soundOn}
                onChange={(e) => setSoundOn(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#171717]"
              />
              Completion tone
            </label>
          </div>

          <div className="border-2 border-ink bg-card p-3">
            <span className="label">Desktop notifications</span>
            <p className={`mb-2 border-2 border-ink px-3 py-2 text-xs ${permissionNote[permission].tone}`}>
              {permissionNote[permission].text}
            </p>
            {permission === 'default' && (
              <Button variant="primary" size="sm" onClick={() => void requestNotifications()}>
                Enable notifications
              </Button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>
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
                  {finished ? 'Done' : running ? 'Focusing' : 'Ready'}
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

          {finished && (
            <p className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm font-medium">
              Focus session complete. Take a short break — you have earned it.
            </p>
          )}

          <StatRow>
            <StatBox label="Duration" value={`${minutes} min`} tone="yellow" />
            <StatBox label="Remaining" value={formatClock(remaining)} tone="blue" />
            <StatBox
              label="Notifications"
              value={
                permission === 'granted'
                  ? 'On'
                  : permission === 'denied'
                    ? 'Blocked'
                    : permission === 'unsupported'
                      ? 'N/A'
                      : 'Off'
              }
              tone="coral"
            />
            <StatBox label="Progress" value={`${Math.round(progress * 100)}%`} tone="mint" />
          </StatRow>

          <p className="hint">
            Notification permission is only requested when you press the button — browsers block
            permission prompts that happen without a user gesture.
          </p>
        </>
      }
    />
  )
}
