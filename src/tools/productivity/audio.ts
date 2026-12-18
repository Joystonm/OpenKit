/**
 * A tiny Web Audio helper for the timer chimes.
 *
 * No audio files are loaded — the tones are synthesised with oscillators, so
 * everything stays local and the bundle stays small.
 */

let audioContext: AudioContext | null = null

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (audioContext) return audioContext
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    audioContext = new Ctor()
    return audioContext
  } catch {
    return null
  }
}

/**
 * Play a short chime. `notes` are frequencies played in sequence, each for
 * `stepMs`. Returns false when the browser has no audio support.
 */
export function playChime(notes: number[] = [880, 1174.66], stepMs = 180): boolean {
  const ctx = getContext()
  if (!ctx) return false
  try {
    // Browsers suspend the context until a user gesture; resume is a no-op
    // when it is already running.
    void ctx.resume()
    const start = ctx.currentTime
    notes.forEach((frequency, index) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(frequency, start + index * (stepMs / 1000))

      const at = start + index * (stepMs / 1000)
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + stepMs / 1000)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(at)
      osc.stop(at + stepMs / 1000 + 0.02)
    })
    return true
  } catch {
    return false
  }
}

/** A two-note "ding dong" for a finished session. */
export function playCompleteChime(): boolean {
  return playChime([659.25, 987.77], 220)
}

/** A single low tone for a countdown reaching zero. */
export function playTickChime(): boolean {
  return playChime([440], 320)
}
