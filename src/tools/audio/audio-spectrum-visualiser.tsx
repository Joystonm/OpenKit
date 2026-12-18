import { useCallback, useEffect, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  computeSpectrum,
  formatDuration,
  getAudioContext,
  mixToMono,
  useAudioFile,
  useObjectUrl,
} from './shared'

type View = 'waveform' | 'spectrogram' | 'live'

const CANVAS_WIDTH = 960
const CANVAS_HEIGHT = 420
const FFT_SIZE = 1024

/**
 * Audio Spectrum Visualiser — draws the shape of a recording.
 *
 * Three views are offered: a waveform envelope, a spectrogram computed with
 * an FFT, and a live spectrum that follows playback through an AnalyserNode.
 */
export default function AudioSpectrumVisualiserTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [view, setView] = useState<View>('spectrogram')
  const [outError, setOutError] = useState<string | null>(null)
  const [liveReady, setLiveReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null)
  const rafRef = useRef<number | null>(null)
  const url = useObjectUrl(file)

  /** Paint the offline views: the waveform envelope or the spectrogram. */
  const drawStatic = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !decoded) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = CANVAS_WIDTH
    canvas.height = CANVAS_HEIGHT
    ctx.fillStyle = '#171717'
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

    const mono = mixToMono(decoded.channels)
    const frames = mono.length

    if (view === 'waveform') {
      const columns = CANVAS_WIDTH
      const perColumn = Math.max(1, Math.floor(frames / columns))
      const mid = CANVAS_HEIGHT / 2
      ctx.strokeStyle = '#9FE3BE'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let x = 0; x < columns; x += 1) {
        const start = x * perColumn
        let min = 0
        let max = 0
        for (let i = 0; i < perColumn; i += 1) {
          const value = mono[start + i] ?? 0
          if (value < min) min = value
          if (value > max) max = value
        }
        ctx.moveTo(x + 0.5, mid - max * mid)
        ctx.lineTo(x + 0.5, mid - min * mid)
      }
      ctx.stroke()
      ctx.strokeStyle = 'rgba(247,245,239,0.25)'
      ctx.beginPath()
      ctx.moveTo(0, mid)
      ctx.lineTo(CANVAS_WIDTH, mid)
      ctx.stroke()
    } else if (view === 'spectrogram') {
      const columns = CANVAS_WIDTH
      const perColumn = Math.max(1, Math.floor(frames / columns))
      const image = ctx.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT)
      const data = image.data
      for (let x = 0; x < columns; x += 1) {
        const start = x * perColumn
        const spectrum = computeSpectrum(mono, start, FFT_SIZE)
        let max = 0
        for (let k = 0; k < spectrum.length; k += 1) {
          if (spectrum[k] > max) max = spectrum[k]
        }
        const scale = max > 0 ? 1 / max : 0
        for (let y = 0; y < CANVAS_HEIGHT; y += 1) {
          // Low frequencies at the bottom, high ones at the top.
          const bin = Math.min(
            spectrum.length - 1,
            Math.floor(((CANVAS_HEIGHT - 1 - y) / CANVAS_HEIGHT) * spectrum.length),
          )
          const magnitude = Math.min(1, spectrum[bin] * scale)
          const [r, g, b] = rampColour(magnitude)
          const offset = (y * CANVAS_WIDTH + x) * 4
          data[offset] = r
          data[offset + 1] = g
          data[offset + 2] = b
          data[offset + 3] = 255
        }
      }
      ctx.putImageData(image, 0, 0)
    } else {
      // The live view is drawn by the animation loop; show a flat baseline
      // until playback starts so the canvas is never blank.
      ctx.strokeStyle = 'rgba(247,245,239,0.2)'
      ctx.beginPath()
      ctx.moveTo(0, CANVAS_HEIGHT - 1)
      ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT - 1)
      ctx.stroke()
    }
  }, [decoded, view])

  useEffect(() => {
    if (view === 'live') return
    // Leaving the live view must stop its animation loop, or it would keep
    // painting over the static drawing.
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setPlaying(false)
    drawStatic()
  }, [drawStatic, view])

  useEffect(() => {
    setOutError(null)
    setLiveReady(false)
  }, [file, view])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      try {
        sourceRef.current?.disconnect()
      } catch {
        // Already disconnected.
      }
      sourceRef.current = null
      analyserRef.current = null
    }
  }, [])

  /** Connect the preview element to an AnalyserNode, once per element. */
  const ensureAnalyser = (): AnalyserNode | null => {
    const element = audioRef.current
    if (!element) return null
    if (analyserRef.current) return analyserRef.current
    try {
      const context = getAudioContext()
      const source = context.createMediaElementSource(element)
      const analyser = context.createAnalyser()
      analyser.fftSize = FFT_SIZE * 2
      analyser.smoothingTimeConstant = 0.75
      source.connect(analyser)
      analyser.connect(context.destination)
      sourceRef.current = source
      analyserRef.current = analyser
      setLiveReady(true)
      return analyser
    } catch {
      setOutError(
        'This browser would not let the preview be analysed. Use the waveform or spectrogram view instead — both are computed from the decoded samples.',
      )
      return null
    }
  }

  /** Draw the live frequency bars while the preview plays. */
  const startLive = useCallback(() => {
    const canvas = canvasRef.current
    const analyser = analyserRef.current
    if (!canvas || !analyser) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = CANVAS_WIDTH
    canvas.height = CANVAS_HEIGHT
    const bins = new Uint8Array(analyser.frequencyBinCount)
    const barCount = 72

    const draw = () => {
      analyser.getByteFrequencyData(bins)
      ctx.fillStyle = '#171717'
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

      const barWidth = CANVAS_WIDTH / barCount
      for (let i = 0; i < barCount; i += 1) {
        // Group the bins logarithmically so the low end is not squeezed.
        const start = Math.floor((i / barCount) ** 2 * bins.length)
        const end = Math.max(start + 1, Math.floor(((i + 1) / barCount) ** 2 * bins.length))
        let sum = 0
        for (let k = start; k < end && k < bins.length; k += 1) sum += bins[k]
        const value = sum / (end - start) / 255
        const height = Math.max(1, value * (CANVAS_HEIGHT - 20))
        ctx.fillStyle = value > 0.66 ? '#FF8066' : value > 0.33 ? '#FFE45C' : '#78A9FF'
        ctx.fillRect(i * barWidth + 1, CANVAS_HEIGHT - height, barWidth - 2, height)
      }

      ctx.fillStyle = 'rgba(247,245,239,0.7)'
      ctx.font = '12px "JetBrains Mono", monospace'
      ctx.fillText('20 Hz', 6, 16)
      ctx.fillText('20 kHz', CANVAS_WIDTH - 70, 16)

      rafRef.current = requestAnimationFrame(draw)
    }
    rafRef.current = requestAnimationFrame(draw)
  }, [])

  const toggleLive = async () => {
    const element = audioRef.current
    if (!element) return
    if (playing) {
      element.pause()
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      setPlaying(false)
      return
    }
    const analyser = ensureAnalyser()
    if (!analyser) return
    const context = getAudioContext()
    if (context.state === 'suspended') await context.resume()
    try {
      await element.play()
    } catch {
      setOutError('The browser blocked playback of the preview. Press play again to allow it.')
      return
    }
    setPlaying(true)
    startLive()
  }

  const exportPng = async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) {
      setOutError('Could not export the canvas as a PNG.')
      return
    }
    downloadBlob(blob, 'audio-visualiser.png')
  }

  const resetAll = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    setPlaying(false)
    reset()
    setOutError(null)
  }

  return (
    <ToolShell
      inputTitle="Source audio"
      outputTitle="Visualisation"
      inputAccent="coral"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div>
            <span className="label" id="vis-view-label">
              View
            </span>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="vis-view-label">
              <Button
                size="sm"
                variant={view === 'waveform' ? 'primary' : 'secondary'}
                onClick={() => setView('waveform')}
                aria-pressed={view === 'waveform'}
              >
                Waveform
              </Button>
              <Button
                size="sm"
                variant={view === 'spectrogram' ? 'primary' : 'secondary'}
                onClick={() => setView('spectrogram')}
                aria-pressed={view === 'spectrogram'}
              >
                Spectrogram
              </Button>
              <Button
                size="sm"
                variant={view === 'live' ? 'primary' : 'secondary'}
                onClick={() => setView('live')}
                aria-pressed={view === 'live'}
              >
                Live spectrum
              </Button>
            </div>
          </div>
          <p className="text-sm text-ink-600">
            {view === 'waveform'
              ? 'The waveform draws the peak of every column of samples across the whole recording, so you can see where the loud and quiet parts are.'
              : view === 'spectrogram'
                ? `The spectrogram runs a ${FFT_SIZE}-point FFT over the recording. Time runs left to right and frequency runs bottom to top, so you can see which sounds appear at which moments.`
                : 'The live spectrum follows playback through an AnalyserNode and updates in real time. Press Play spectrum to start it.'}
          </p>
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*"
            label="Drop an audio file here"
            hint="Visualised from the decoded samples"
          />
          {url && (
            <audio
              ref={audioRef}
              src={url}
              controls
              preload="auto"
              className="w-full border-2 border-ink bg-white"
            >
              Your browser cannot play this audio file.
            </audio>
          )}
          <div className="flex flex-wrap gap-2">
            {view === 'live' && (
              <Button variant="primary" onClick={() => void toggleLive()} disabled={!url}>
                {playing ? 'Stop spectrum' : 'Play spectrum'}
              </Button>
            )}
            <Button variant="secondary" onClick={() => void exportPng()} disabled={!decoded}>
              Export PNG
            </Button>
            {file && (
              <Button variant="ghost" onClick={resetAll}>
                Reset
              </Button>
            )}
          </div>
          {loading && <p className="text-sm text-ink-600">Decoding the file…</p>}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {outError && <ErrorState message={outError} />}
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="w-full border-2 border-ink bg-ink"
            aria-label="Audio visualisation"
          />
          {decoded && (
            <StatRow>
              <StatBox label="Duration" value={formatDuration(decoded.duration)} tone="yellow" />
              <StatBox label="Sample rate" value={`${decoded.sampleRate.toLocaleString()} Hz`} tone="blue" />
              <StatBox label="Channels" value={decoded.channelCount === 1 ? 'Mono' : `${decoded.channelCount}`} tone="coral" />
              <StatBox
                label="Frames"
                value={(decoded.channels[0]?.length ?? 0).toLocaleString()}
                tone="mint"
              />
            </StatRow>
          )}
          {view === 'live' && (
            <p className="text-sm text-ink-600">
              {liveReady
                ? 'The analyser is connected to the preview. Press Stop spectrum to pause the drawing; the PNG export captures whatever is on the canvas at that moment.'
                : 'The analyser connects the first time you press Play spectrum.'}
            </p>
          )}
          {view === 'spectrogram' && (
            <p className="text-sm text-ink-600">
              The spectrogram is computed from the decoded samples in the browser. Each column is
              scaled to its own peak, so quiet passages still show their shape instead of vanishing.
            </p>
          )}
          {view === 'waveform' && (
            <p className="text-sm text-ink-600">
              The waveform is drawn from the decoded samples, so it shows the audio the browser
              actually plays rather than the file&rsquo;s stored bytes.
            </p>
          )}
          {!error && !decoded && !loading && (
            <p className="text-sm text-ink-400">Choose an audio file to visualise it.</p>
          )}
        </>
      }
    />
  )
}

/**
 * Map a magnitude of 0…1 onto the OpenKit accent ramp.
 *
 * Blue for quiet, yellow for mid, coral for loud.
 */
function rampColour(magnitude: number): [number, number, number] {
  const stops: { at: number; colour: [number, number, number] }[] = [
    { at: 0, colour: [23, 23, 23] },
    { at: 0.25, colour: [58, 96, 160] },
    { at: 0.5, colour: [120, 169, 255] },
    { at: 0.75, colour: [255, 228, 92] },
    { at: 1, colour: [255, 128, 102] },
  ]
  const value = Math.max(0, Math.min(1, magnitude))
  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i]
    const b = stops[i + 1]
    if (value >= a.at && value <= b.at) {
      const t = (value - a.at) / (b.at - a.at)
      return [
        Math.round(a.colour[0] + (b.colour[0] - a.colour[0]) * t),
        Math.round(a.colour[1] + (b.colour[1] - a.colour[1]) * t),
        Math.round(a.colour[2] + (b.colour[2] - a.colour[2]) * t),
      ]
    }
  }
  return stops[stops.length - 1].colour
}
