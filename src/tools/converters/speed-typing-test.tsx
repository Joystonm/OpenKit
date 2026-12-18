import { useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'

const PASSAGE =
  'The best way to predict the future is to create it. Every tool you open in ' +
  'this browser runs entirely on your own machine, so nothing you type is sent ' +
  'anywhere. Measure your speed, check your accuracy, and try to beat your own ' +
  'record on the next run.'

const DURATIONS = [30, 60]

/**
 * Speed Typing Test — words per minute and accuracy over a fixed time.
 *
 * The passage is compared character by character with what was typed, so the
 * accuracy figure reflects real mistakes rather than a word-level estimate.
 */
export default function SpeedTypingTestTool(_props: ToolComponentProps) {
  const [duration, setDuration] = useState(30)
  const [typed, setTyped] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [finished, setFinished] = useState(false)
  const [running, setRunning] = useState(false)
  const startedAtRef = useRef<number | null>(null)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      if (startedAtRef.current === null) return
      const passed = (Date.now() - startedAtRef.current) / 1000
      if (passed >= duration) {
        setElapsed(duration * 1000)
        setRunning(false)
        setFinished(true)
        startedAtRef.current = null
        return
      }
      setElapsed(passed * 1000)
    }, 100)
    return () => window.clearInterval(id)
  }, [duration, running])

  const handleChange = (value: string) => {
    if (finished) return
    if (startedAtRef.current === null) {
      startedAtRef.current = Date.now()
      setRunning(true)
    }
    setTyped(value)
  }

  const reset = () => {
    setTyped('')
    setElapsed(0)
    setFinished(false)
    setRunning(false)
    startedAtRef.current = null
  }

  const stats = useMemo(() => {
    let correct = 0
    for (let i = 0; i < typed.length; i += 1) {
      if (typed[i] === PASSAGE[i]) correct += 1
    }
    const minutes = elapsed / 60000
    const wpm = minutes > 0 ? typed.length / 5 / minutes : 0
    const accuracy = typed.length > 0 ? (correct / typed.length) * 100 : 100
    return { correct, errors: typed.length - correct, wpm, accuracy }
  }, [elapsed, typed])

  const remaining = Math.max(0, duration * 1000 - elapsed)

  const summary = useMemo(() => {
    const lines = [
      `Duration: ${duration}s`,
      `Characters typed: ${typed.length}`,
      `Correct: ${stats.correct}`,
      `Errors: ${stats.errors}`,
      `Speed: ${Math.round(stats.wpm)} WPM`,
      `Accuracy: ${stats.accuracy.toFixed(1)}%`,
    ]
    return lines.join('\n')
  }, [duration, stats, typed.length])

  return (
    <ToolShell
      inputTitle="Type here"
      outputTitle="Live results"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="st-duration">
              Test length
            </label>
            <select
              id="st-duration"
              className="select"
              value={duration}
              disabled={running || finished}
              onChange={(e) => {
                setDuration(Number(e.target.value))
                reset()
              }}
            >
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {d} seconds
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="st-input">
              Your typing
            </label>
            <textarea
              id="st-input"
              className="textarea font-mono text-[13px]"
              rows={6}
              value={typed}
              disabled={finished}
              onChange={(e) => handleChange(e.target.value)}
              placeholder="Start typing — the clock starts with your first keystroke"
              spellCheck={false}
            />
            <p className="hint mt-1">
              {finished
                ? 'Time is up. Reset to run the test again.'
                : running
                  ? `${(remaining / 1000).toFixed(1)} seconds left`
                  : 'The clock starts with your first keystroke.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          <StatRow>
            <StatBox
              label="Speed"
              tone="yellow"
              value={`${Math.round(stats.wpm)} WPM`}
              hint="Five characters count as one word"
            />
            <StatBox
              label="Accuracy"
              tone="mint"
              value={`${stats.accuracy.toFixed(1)}%`}
              hint={`${stats.errors} mistakes`}
            />
            <StatBox
              label="Characters"
              value={typed.length}
              hint={`${stats.correct} correct`}
            />
            <StatBox
              label="Time left"
              tone="coral"
              value={`${(remaining / 1000).toFixed(1)}s`}
            />
          </StatRow>

          <div>
            <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Passage
            </h3>
            <p className="border-2 border-ink bg-paper p-3 font-mono text-[13px] leading-relaxed">
              {PASSAGE.split('').map((char, index) => {
                const typedChar = typed[index]
                const isCorrect = typedChar === char
                const isTyped = index < typed.length
                const color = !isTyped
                  ? 'text-ink-400'
                  : isCorrect
                    ? 'text-ink'
                    : 'text-accent-coral'
                return (
                  <span key={index} className={color}>
                    {char}
                    {isTyped && !isCorrect ? '×' : ''}
                  </span>
                )
              })}
            </p>
            <p className="hint mt-1">
              Correct characters are shown in black, mistakes in coral with a
              cross, and the rest in grey.
            </p>
          </div>

          {finished && (
            <>
              <div className="border-2 border-ink bg-accent-mint p-3">
                <h3 className="font-display text-sm font-bold uppercase tracking-wider">
                  Result
                </h3>
                <p className="mt-1 text-sm">
                  You typed {typed.length} characters in {duration} seconds at{' '}
                  {Math.round(stats.wpm)} WPM with {stats.accuracy.toFixed(1)}%
                  accuracy.
                </p>
              </div>
              <CopyButton value={summary} label="Copy summary" size="sm" />
            </>
          )}

          {typed.length === 0 && !finished && (
            <div className="flex min-h-[120px] items-center justify-center border-2 border-dashed border-ink-200 bg-card px-4 text-center text-sm text-ink-400">
              Type the passage above to start the test.
            </div>
          )}
        </div>
      }
    />
  )
}
