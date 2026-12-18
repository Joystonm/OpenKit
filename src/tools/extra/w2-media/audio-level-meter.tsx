import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { getAudioContext, useAudioFile, useObjectUrl } from './audio-runtime'
import {
  clamp,
  dbFromAmplitude,
  formatDuration,
  integratedLufs,
  measureLevels,
  type LevelReading,
} from './lib'

/** The bottom of the meter scale, in dBFS. */
const METER_FLOOR = -60

/**
 * Level Meter — measures and shows the level of a decoded file.
 *
 * RMS and peak come straight from the samples. The LUFS figure is an
 * approximation of the EBU R128 / ITU-R BS.1770 measurement, so it is
 * labelled as an estimate rather than a certified value.
 */
export default function AudioLevelMeterTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const url = useObjectUrl(file)

  const [playing, setPlaying] = useState(false)
  const [liveDb, setLiveDb] = useState<number | null>(null)
  const [livePeak, setLivePeak] = useState<number | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const frameRef = useRef<number | null>(null)

  const stop = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
    try {
      sourceRef.current?.stop()
    } catch {
      // Already stopped.
    }
    sourceRef.current?.disconnect()
    sourceRef.current = null
    analyserRef.current?.disconnect()
    analyserRef.current = null
    setPlaying(false)
    setLiveDb(null)
    setLivePeak(null)
  }, [])

  useEffect(() => stop, [stop])

  const levels: LevelReading | null = useMemo(() => {
    if (!decoded) return null
    return measureLevels(decoded.channels)
  }, [decoded])

  const lufs = useMemo(() => {
    if (!decoded) return null
    return integratedLufs(decoded.channels, decoded.sampleRate)
  }, [decoded])

  const crestFactor = useMemo(() => {
    if (!levels || !(levels.rms > 0)) return null
    return levels.peakDb - levels.rmsDb
  }, [levels])

  const play = useCallback(() => {
    if (!decoded) return
    stop()
    const context = getAudioContext()
    if (context.state === 'suspended') void context.resume()

    const buffer = context.createBuffer(
      Math.max(1, decoded.channels.length),
      Math.max(1, decoded.channels[0]?.length ?? 1),
      decoded.sampleRate,
    )
    for (let c = 0; c < decoded.channels.length; c += 1) {
      buffer.getChannelData(c).set(decoded.channels[c])
    }

    const source = context.createBufferSource()
    source.buffer = buffer
    const analyser = context.createAnalyser()
    analyser.fftSize = 2048
    source.connect(analyser)
    analyser.connect(context.destination)
    source.start()
    sourceRef.current = source
    analyserRef.current = analyser
    setPlaying(true)

    const data = new Uint8Array(analyser.fftSize)
    const tick = () => {
      analyser.getByteTimeDomainData(data)
      let peak = 0
      let sum = 0
      for (let i = 0; i < data.length; i += 1) {
        const value = (data[i] - 128) / 128
        sum += value * value
        const absolute = Math.abs(value)
        if (absolute > peak) peak = absolute
      }
      const rms = Math.sqrt(sum / data.length)
      setLiveDb(dbFromAmplitude(rms))
      setLivePeak(dbFromAmplitude(peak))
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)

    source.onended = () => {
      stop()
    }
  }, [decoded, stop])

  const meterDb = liveDb ?? levels?.rmsDb ?? null
  const meterPercent = meterDb === null ? 0 : ((clamp(meterDb, METER_FLOOR, 0) - METER_FLOOR) / -METER_FLOOR) * 100
  const peakPercent =
    livePeak !== null
      ? ((clamp(livePeak, METER_FLOOR, 0) - METER_FLOOR) / -METER_FLOOR) * 100
      : levels
        ? ((clamp(levels.peakDb, METER_FLOOR, 0) - METER_FLOOR) / -METER_FLOOR) * 100
        : 0

  return (
    <ToolShell
      inputTitle="Audio file"
      outputTitle="Levels"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*,.mp3,.wav,.m4a,.flac,.ogg"
            label="Drop an audio file here"
            hint="Decoded locally with the Web Audio API"
          />
          {url && (
            <audio
              src={url}
              controls
              aria-label={`Audio file to measure${file ? `: ${file.name}` : ''}`}
              className="w-full border-2 border-ink bg-white"
            >
              Your browser cannot play this audio file.
            </audio>
          )}
          {loading && <p className="text-sm text-ink-600">Decoding the file…</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={play} disabled={!decoded || playing}>
              {playing ? 'Playing…' : 'Play and meter'}
            </Button>
            <Button variant="ghost" onClick={stop} disabled={!playing}>
              Stop
            </Button>
            {file && (
              <Button variant="ghost" onClick={reset}>
                Reset
              </Button>
            )}
          </div>
        </>
      }
      output={
        <div aria-live="polite" className="flex flex-col gap-3">
          {error && <ErrorState message={error} />}
          {levels ? (
            <>
              <StatRow>
                <StatBox
                  label="Integrated loudness"
                  value={lufs === null || !Number.isFinite(lufs) ? '—' : `${lufs.toFixed(1)} LUFS`}
                  tone="yellow"
                  hint="approximate EBU R128"
                />
                <StatBox
                  label="RMS level"
                  value={
                    Number.isFinite(levels.rmsDb) ? `${levels.rmsDb.toFixed(1)} dBFS` : '−∞ dBFS'
                  }
                  tone="blue"
                  hint="average level"
                />
                <StatBox
                  label="Peak level"
                  value={
                    Number.isFinite(levels.peakDb) ? `${levels.peakDb.toFixed(1)} dBFS` : '−∞ dBFS'
                  }
                  tone="coral"
                  hint="highest sample"
                />
                <StatBox
                  label="Crest factor"
                  value={crestFactor === null ? '—' : `${crestFactor.toFixed(1)} dB`}
                  tone="mint"
                  hint="peak over RMS"
                />
              </StatRow>

              <div className="border-2 border-ink bg-card px-3 py-3">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                    Level meter
                  </h3>
                  <span className="font-mono text-sm">
                    {meterDb === null || !Number.isFinite(meterDb)
                      ? '−∞ dBFS'
                      : `${meterDb.toFixed(1)} dBFS`}
                  </span>
                </div>
                <div
                  className="relative mt-2 h-6 w-full border-2 border-ink bg-white"
                  role="meter"
                  aria-label="Live level meter"
                  aria-valuemin={METER_FLOOR}
                  aria-valuemax={0}
                  aria-valuenow={meterDb === null ? METER_FLOOR : Math.round(meterDb)}
                  aria-valuetext={
                    meterDb === null || !Number.isFinite(meterDb)
                      ? 'No level'
                      : `${meterDb.toFixed(1)} decibels full scale`
                  }
                >
                  <div
                    className="absolute left-0 top-0 h-full bg-mint"
                    style={{ width: `${meterPercent}%` }}
                  />
                  <div
                    className="absolute top-0 h-full w-1 bg-coral"
                    style={{ left: `calc(${peakPercent}% - 2px)` }}
                  />
                </div>
                <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-400">
                  <span>−60</span>
                  <span>−30</span>
                  <span>−12</span>
                  <span>0 dBFS</span>
                </div>
                <p className="mt-2 text-xs text-ink-600">
                  {playing
                    ? 'Live meter — the needle follows the playback, the coral mark holds the recent peak.'
                    : 'Play the file to move the meter; the bars show the measured RMS and peak of the whole file.'}
                </p>
              </div>

              <StatRow>
                <StatBox
                  label="Duration"
                  value={formatDuration(decoded?.duration ?? 0)}
                  tone="yellow"
                />
                <StatBox
                  label="Sample rate"
                  value={`${(decoded?.sampleRate ?? 0).toLocaleString()} Hz`}
                  tone="blue"
                />
                <StatBox
                  label="Channels"
                  value={String(decoded?.channelCount ?? 0)}
                  tone="coral"
                />
                <StatBox
                  label="File size"
                  value={file ? formatBytes(file.size) : '—'}
                  tone="mint"
                />
              </StatRow>

              <p className="text-sm text-ink-600">
                Broadcast delivery targets roughly −23 LUFS integrated for streaming, −24 for
                EBU R128 broadcast, and −16 for a mastered music release. {lufs !== null &&
                  Number.isFinite(lufs) &&
                  `This file measures about ${lufs.toFixed(1)} LUFS.`}
              </p>
              {decoded && decoded.channelCount > 1 && (
                <p className="text-sm text-ink-600">
                  The RMS and peak figures cover both channels together; the loudness figure
                  follows the BS.1770 weighting curve.
                </p>
              )}
              <p className="text-xs text-ink-400">
                The LUFS value is an approximation of the reference measurement: it uses the
                BS.1770 K-weighting and the standard dual gate, but it is not a certified EBU
                reading.
              </p>
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">Load an audio file to measure its levels.</p>
            )
          )}
        </div>
      }
    />
  )
}
