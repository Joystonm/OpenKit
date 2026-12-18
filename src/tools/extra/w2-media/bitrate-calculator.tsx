import { useCallback, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { decodeAudioFile, useObjectUrl } from './audio-runtime'
import {
  BIT_DEPTHS,
  RATE_CONTROL_NOTES,
  SAMPLE_RATES,
  audioQualityLabel,
  computeBitrate,
  computeFileSize,
  formatBitrate,
  formatDuration,
  lossyBitrateKbps,
  pcmBitrateKbps,
  pcmSizeBytes,
  videoQualityLabel,
  vbrPeakKbps,
  type RateControl,
} from './lib'
import { sniffVideoContainer } from './video-runtime'

/** Which direction the calculator is working in. */
type Direction = 'fromSize' | 'fromBitrate'

/**
 * Bitrate Calculator — works out a file's bitrate from its size and length,
 * or the size a target bitrate would produce.
 *
 * The audio and video tools share this component; `tool.id` decides whether
 * the extra controls are about sample rates and bit depths, or about
 * resolution and quality.
 */
export default function BitrateCalculatorTool({ tool }: ToolComponentProps) {
  const isVideo = tool.id === 'media-video-bitrate-calculator'

  const [direction, setDirection] = useState<Direction>('fromSize')
  const [file, setFile] = useState<File | null>(null)
  const [sizeMb, setSizeMb] = useState('4')
  const [duration, setDuration] = useState('60')
  const [bitrate, setBitrate] = useState('500')
  const [rateControl, setRateControl] = useState<RateControl>('cbr')
  const [sampleRate, setSampleRate] = useState<number>(44100)
  const [bitDepth, setBitDepth] = useState<number>(16)
  const [channels, setChannels] = useState<number>(2)
  const [width, setWidth] = useState(1920)
  const [height, setHeight] = useState(1080)
  const [fps, setFps] = useState(30)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const url = useObjectUrl(file)

  const numericSizeMb = Number(sizeMb)
  const numericDuration = Number(duration)
  const numericBitrate = Number(bitrate)

  const bytes = numericSizeMb * 1024 * 1024

  /** The bitrate and size the current inputs imply. */
  const derived = useMemo(() => {
    if (direction === 'fromSize') {
      const result = computeBitrate(bytes, numericDuration)
      const size = computeFileSize(result.kbps, numericDuration)
      return {
        kbps: result.kbps,
        bytes: size,
        label: result.label,
      }
    }
    const size = computeFileSize(numericBitrate, numericDuration)
    const result = computeBitrate(size, numericDuration)
    return {
      kbps: result.kbps,
      bytes: size,
      label: result.label,
    }
  }, [bytes, direction, numericBitrate, numericDuration])

  const peakKbps = rateControl === 'vbr' ? vbrPeakKbps(derived.kbps) : derived.kbps

  /** Read the real size and length of a dropped file. */
  const loadFile = useCallback(async (next: File): Promise<void> => {
    setBusy(true)
    setNote(null)
    try {
      if (isVideo) {
        const video = document.createElement('video')
        video.preload = 'metadata'
        video.muted = true
        const meta = await new Promise<{ duration: number; width: number; height: number }>(
          (resolve, reject) => {
            const done = () =>
              resolve({
                duration: Number.isFinite(video.duration) ? video.duration : 0,
                width: video.videoWidth,
                height: video.videoHeight,
              })
            video.addEventListener('loadedmetadata', done, { once: true })
            video.addEventListener(
              'error',
              () => reject(new Error('This browser could not read that video file.')),
              { once: true },
            )
            video.src = URL.createObjectURL(next)
          },
        )
        setSizeMb((next.size / 1024 / 1024).toFixed(2))
        if (meta.duration > 0) setDuration(meta.duration.toFixed(2))
        if (meta.width > 0 && meta.height > 0) {
          setWidth(meta.width)
          setHeight(meta.height)
        }
        setDirection('fromSize')
        const container = sniffVideoContainer(new Uint8Array(await next.slice(0, 16).arrayBuffer()))
        setNote(
          container
            ? `Loaded ${next.name} — ${container}.`
            : `Loaded ${next.name}. Its container could not be identified from the header.`,
        )
      } else {
        const decoded = await decodeAudioFile(next)
        setSizeMb((next.size / 1024 / 1024).toFixed(2))
        setDuration(decoded.duration.toFixed(2))
        setChannels(decoded.channelCount)
        setDirection('fromSize')
        setNote(
          `Loaded ${next.name} — decoded at ${decoded.sampleRate.toLocaleString()} Hz, ${decoded.channelCount} channel${decoded.channelCount === 1 ? '' : 's'}.`,
        )
      }
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not read that file.')
    } finally {
      setBusy(false)
    }
  }, [isVideo])

  const reset = () => {
    setFile(null)
    setNote(null)
    setSizeMb('4')
    setDuration('60')
    setBitrate('500')
  }

  const pcmKbps = pcmBitrateKbps(sampleRate, bitDepth, channels)
  const pcmBytes = pcmSizeBytes(sampleRate, bitDepth, channels, numericDuration)
  const lossyKbps = lossyBitrateKbps(sampleRate, channels, 16)

  return (
    <ToolShell
      inputTitle="Numbers"
      outputTitle="Result"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="bitrate-direction">
                Calculate
              </label>
              <select
                id="bitrate-direction"
                className="select w-56"
                value={direction}
                onChange={(e) => setDirection(e.target.value === 'fromBitrate' ? 'fromBitrate' : 'fromSize')}
              >
                <option value="fromSize">Bitrate from file size and duration</option>
                <option value="fromBitrate">File size from bitrate and duration</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="bitrate-control">
                Rate control
              </label>
              <select
                id="bitrate-control"
                className="select w-32"
                value={rateControl}
                onChange={(e) =>
                  setRateControl(
                    e.target.value === 'vbr' ? 'vbr' : e.target.value === 'abr' ? 'abr' : 'cbr',
                  )
                }
              >
                <option value="cbr">CBR</option>
                <option value="vbr">VBR</option>
                <option value="abr">ABR</option>
              </select>
            </div>
          </div>
          <p className="text-sm text-ink-600">{RATE_CONTROL_NOTES[rateControl]}</p>
        </div>
      }
      input={
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="bitrate-size">
                File size (MB)
              </label>
              <input
                id="bitrate-size"
                className="input w-32"
                type="number"
                min={0}
                step={0.01}
                value={sizeMb}
                onChange={(e) => setSizeMb(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="bitrate-duration">
                Duration (seconds)
              </label>
              <input
                id="bitrate-duration"
                className="input w-32"
                type="number"
                min={0}
                step={0.1}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="bitrate-value">
                Target bitrate (kbps)
              </label>
              <input
                id="bitrate-value"
                className="input w-32"
                type="number"
                min={0}
                step={1}
                value={bitrate}
                onChange={(e) => setBitrate(e.target.value)}
                disabled={direction !== 'fromBitrate'}
              />
            </div>
          </div>

          {isVideo ? (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="label" htmlFor="bitrate-width">
                  Width (px)
                </label>
                <input
                  id="bitrate-width"
                  className="input w-28"
                  type="number"
                  min={1}
                  step={1}
                  value={width}
                  onChange={(e) => setWidth(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
              <div>
                <label className="label" htmlFor="bitrate-height">
                  Height (px)
                </label>
                <input
                  id="bitrate-height"
                  className="input w-28"
                  type="number"
                  min={1}
                  step={1}
                  value={height}
                  onChange={(e) => setHeight(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
              <div>
                <label className="label" htmlFor="bitrate-fps">
                  Frame rate (fps)
                </label>
                <input
                  id="bitrate-fps"
                  className="input w-24"
                  type="number"
                  min={1}
                  step={1}
                  value={fps}
                  onChange={(e) => setFps(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="label" htmlFor="bitrate-sample-rate">
                  Sample rate (Hz)
                </label>
                <select
                  id="bitrate-sample-rate"
                  className="select w-32"
                  value={sampleRate}
                  onChange={(e) => setSampleRate(Number(e.target.value))}
                >
                  {SAMPLE_RATES.map((rate) => (
                    <option key={rate} value={rate}>
                      {rate.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="bitrate-bit-depth">
                  Bit depth
                </label>
                <select
                  id="bitrate-bit-depth"
                  className="select w-28"
                  value={bitDepth}
                  onChange={(e) => setBitDepth(Number(e.target.value))}
                >
                  {BIT_DEPTHS.map((depth) => (
                    <option key={depth} value={depth}>
                      {depth}-bit
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="bitrate-channels">
                  Channels
                </label>
                <select
                  id="bitrate-channels"
                  className="select w-28"
                  value={channels}
                  onChange={(e) => setChannels(Number(e.target.value))}
                >
                  <option value={1}>Mono</option>
                  <option value={2}>Stereo</option>
                </select>
              </div>
            </div>
          )}

          <FileDrop
            onFiles={(files) => {
              const next = files[0] ?? null
              setFile(next)
              if (next) void loadFile(next)
            }}
            accept={isVideo ? 'video/*' : 'audio/*'}
            label="Drop a file to fill in its real size and length"
            hint={isVideo ? 'MP4, WebM, MOV and AVI are read locally' : 'MP3, WAV, M4A and FLAC are read locally'}
          />
          {url && isVideo && (
            <video
              src={url}
              controls
              playsInline
              muted
              aria-label={`Preview of ${file?.name ?? 'the loaded video'}`}
              className="max-h-[220px] w-full border-2 border-ink bg-black"
            >
              Your browser cannot play this video file.
            </video>
          )}
          {busy && <p className="text-sm text-ink-600">Reading the file…</p>}
          {note && (
            <p className="text-sm text-ink-600" aria-live="polite">
              {note}
            </p>
          )}
          {file && (
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          )}
        </>
      }
      output={
        <div aria-live="polite" className="flex flex-col gap-3">
          <StatRow>
            <StatBox
              label={direction === 'fromSize' ? 'Average bitrate' : 'Bitrate'}
              value={formatBitrate(derived.kbps)}
              tone="yellow"
              hint={`${rateControl.toUpperCase()} · ${audioQualityLabel(derived.kbps)}`}
            />
            <StatBox
              label="File size"
              value={formatBytes(derived.bytes)}
              tone="blue"
              hint={direction === 'fromBitrate' ? 'at the target bitrate' : 'implied by the bitrate'}
            />
            <StatBox
              label="Duration"
              value={
                numericDuration > 0 ? formatDuration(numericDuration) : '—'
              }
              tone="coral"
            />
            <StatBox
              label={rateControl === 'vbr' ? 'Peak bitrate' : 'Peak bitrate (est.)'}
              value={formatBitrate(peakKbps)}
              tone="mint"
              hint={rateControl === 'vbr' ? '1.4× the average' : 'same as the average'}
            />
          </StatRow>

          {isVideo ? (
            <>
              <StatRow>
                <StatBox
                  label="Resolution"
                  value={`${width}×${height}`}
                  tone="yellow"
                  hint={`${((width * height) / 1_000_000).toFixed(2)} megapixels`}
                />
                <StatBox
                  label="Quality"
                  value={videoQualityLabel(derived.kbps, width, height)}
                  tone="blue"
                  hint={`${fps} fps`}
                />
                <StatBox
                  label="Bits per pixel"
                  value={
                    width > 0 && height > 0 && fps > 0
                      ? ((derived.kbps * 1000) / (width * height * fps)).toFixed(4)
                      : '—'
                  }
                  tone="coral"
                  hint="per frame"
                />
                <StatBox
                  label="Data per frame"
                  value={
                    fps > 0 ? formatBytes(Math.round((derived.kbps * 1000) / 8 / fps)) : '—'
                  }
                  tone="mint"
                />
              </StatRow>
              <p className="text-sm text-ink-600">
                Video quality tracks bits per pixel per frame: below 0.03 usually looks soft, 0.08
                and above is comfortably sharp. At {width}×{height} and {fps} fps, this bitrate
                spends {width > 0 && height > 0 && fps > 0 ? ((derived.kbps * 1000) / (width * height * fps)).toFixed(4) : '—'} bits on every pixel of every frame.
              </p>
            </>
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Uncompressed PCM"
                  value={formatBitrate(pcmKbps)}
                  tone="yellow"
                  hint={`${sampleRate.toLocaleString()} Hz · ${bitDepth}-bit · ${channels === 1 ? 'mono' : 'stereo'}`}
                />
                <StatBox
                  label="PCM file size"
                  value={formatBytes(pcmBytes)}
                  tone="blue"
                  hint="at this duration"
                />
                <StatBox
                  label="Compression ratio"
                  value={pcmKbps > 0 ? `${(pcmKbps / derived.kbps).toFixed(2)}×` : '—'}
                  tone="coral"
                  hint="PCM against the compressed file"
                />
                <StatBox
                  label="Lossy equivalent"
                  value={formatBitrate(lossyKbps)}
                  tone="mint"
                  hint="16 bits per sample per channel"
                />
              </StatRow>
              <p className="text-sm text-ink-600">
                Uncompressed PCM at {sampleRate.toLocaleString()} Hz and {bitDepth} bits stores{' '}
                {formatBitrate(pcmKbps)}. A lossy codec needs far less: roughly{' '}
                {formatBitrate(lossyKbps)} to keep 16 bits per sample per channel, and about half
                that for a typical 128 kbps stereo track.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
