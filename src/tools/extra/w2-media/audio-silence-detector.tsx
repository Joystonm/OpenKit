import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadText, formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import { useAudioFile, useObjectUrl } from './audio-runtime'
import {
  dbFromAmplitude,
  findSilence,
  formatDuration,
  formatPrecise,
  mixToMono,
  totalSilence,
  type SilenceRegion,
} from './lib'

/**
 * Silence Detector — finds the quiet stretches inside an audio file.
 *
 * The decoded samples are mixed to mono and measured in short windows. A
 * window whose peak level sits at or below the threshold counts as silent, and
 * runs of silent windows longer than the minimum are reported.
 */
export default function AudioSilenceDetectorTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const url = useObjectUrl(file)

  const [threshold, setThreshold] = useState(-45)
  const [minSilence, setMinSilence] = useState(0.5)
  const [windowLength, setWindowLength] = useState(0.01)

  const regions = useMemo<SilenceRegion[]>(() => {
    if (!decoded) return []
    const mono = mixToMono(decoded.channels)
    return findSilence(mono, decoded.sampleRate, threshold, minSilence, windowLength)
  }, [decoded, minSilence, threshold, windowLength])

  const duration = decoded?.duration ?? 0
  const silentTotal = totalSilence(regions)
  const longest = regions.reduce((max, region) => Math.max(max, region.duration), 0)
  const percent = duration > 0 ? (silentTotal / duration) * 100 : 0

  const csv = useMemo(() => {
    const rows = ['index,start_seconds,end_seconds,duration_seconds,start_timecode,end_timecode']
    regions.forEach((region, index) => {
      rows.push(
        [
          index + 1,
          region.start.toFixed(3),
          region.end.toFixed(3),
          region.duration.toFixed(3),
          formatDuration(region.start),
          formatDuration(region.end),
        ].join(','),
      )
    })
    return rows.join('\n')
  }, [regions])

  return (
    <ToolShell
      inputTitle="Audio file"
      outputTitle="Silent regions"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <label className="label" htmlFor="silence-threshold">
                Silence threshold: {threshold} dBFS
              </label>
              <input
                id="silence-threshold"
                className="w-full"
                type="range"
                min={-70}
                max={-10}
                step={1}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="label" htmlFor="silence-min">
                Minimum silence (s)
              </label>
              <input
                id="silence-min"
                className="input w-28"
                type="number"
                min={0}
                step={0.1}
                value={minSilence}
                onChange={(e) => setMinSilence(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>
            <div>
              <label className="label" htmlFor="silence-window">
                Window (s)
              </label>
              <input
                id="silence-window"
                className="input w-24"
                type="number"
                min={0.005}
                max={1}
                step={0.005}
                value={windowLength}
                onChange={(e) =>
                  setWindowLength(Math.min(1, Math.max(0.005, Number(e.target.value) || 0.01)))
                }
              />
            </div>
          </div>
          <p className="text-sm text-ink-600">
            A {windowLength * 1000} ms window counts as silent when its highest sample is at or
            below {threshold} dBFS. Runs of at least {minSilence} s are listed.
          </p>
        </div>
      }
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
              aria-label={`Audio file to search for silence${file ? `: ${file.name}` : ''}`}
              className="w-full border-2 border-ink bg-white"
            >
              Your browser cannot play this audio file.
            </audio>
          )}
          {loading && <p className="text-sm text-ink-600">Decoding the file…</p>}
          {file && (
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          )}
        </>
      }
      output={
        <div aria-live="polite" className="flex flex-col gap-3">
          {error && <ErrorState message={error} />}
          {decoded ? (
            <>
              <StatRow>
                <StatBox
                  label="Silent regions"
                  value={String(regions.length)}
                  tone="yellow"
                  hint={regions.length === 1 ? 'one stretch' : `${regions.length} stretches`}
                />
                <StatBox
                  label="Total silence"
                  value={formatDuration(silentTotal)}
                  tone="blue"
                  hint={`${percent.toFixed(1)}% of the file`}
                />
                <StatBox
                  label="Longest silence"
                  value={formatPrecise(longest)}
                  tone="coral"
                />
                <StatBox
                  label="File length"
                  value={formatDuration(duration)}
                  tone="mint"
                />
              </StatRow>

              {regions.length > 0 ? (
                <>
                  <div className="overflow-x-auto border-2 border-ink">
                    <table className="w-full border-collapse text-sm">
                      <caption className="sr-only">
                        Silent regions found in {file?.name ?? 'the audio file'}
                      </caption>
                      <thead>
                        <tr className="bg-mint">
                          <th scope="col" className="border-2 border-ink px-2 py-1 text-left">
                            #
                          </th>
                          <th scope="col" className="border-2 border-ink px-2 py-1 text-left">
                            Start
                          </th>
                          <th scope="col" className="border-2 border-ink px-2 py-1 text-left">
                            End
                          </th>
                          <th scope="col" className="border-2 border-ink px-2 py-1 text-left">
                            Length
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {regions.map((region, index) => (
                          <tr key={`${region.start}-${index}`}>
                            <td className="border-2 border-ink px-2 py-1 font-mono">{index + 1}</td>
                            <td className="border-2 border-ink px-2 py-1 font-mono">
                              {formatPrecise(region.start)}
                            </td>
                            <td className="border-2 border-ink px-2 py-1 font-mono">
                              {formatPrecise(region.end)}
                            </td>
                            <td className="border-2 border-ink px-2 py-1 font-mono">
                              {formatPrecise(region.duration)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div>
                    <Button
                      variant="dark"
                      onClick={() => downloadText(csv, 'silence-regions.csv', 'text/csv;charset=utf-8')}
                    >
                      Download CSV
                    </Button>
                  </div>
                </>
              ) : (
                <p className="text-sm text-ink-600">
                  No stretch of at least {minSilence} s fell below {threshold} dBFS.{' '}
                  {decoded
                    ? `The loudest window measured ${dbFromAmplitude(measurePeak(decoded.channels)).toFixed(1)} dBFS.`
                    : ''}
                </p>
              )}
              {file && (
                <p className="text-xs text-ink-400">
                  {file.name} — {formatBytes(file.size)} — decoded at{' '}
                  {decoded?.sampleRate.toLocaleString()} Hz
                </p>
              )}
            </>
          ) : (
            !error && (
              <p className="text-sm text-ink-400">Load an audio file to look for silence in it.</p>
            )
          )}
        </div>
      }
    />
  )
}

/** The highest absolute sample value across every channel. */
function measurePeak(channels: Float32Array[]): number {
  let peak = 0
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      const absolute = Math.abs(channel[i])
      if (absolute > peak) peak = absolute
    }
  }
  return peak
}
