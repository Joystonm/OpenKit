import { useCallback, useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import { downloadJson, formatBytes } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  parseId3v1,
  parseId3v2,
  parseMp4Metadata,
  parseRiffInfo,
  parseWavFormat,
  sniffAudioContainer,
  type Id3Tags,
} from './containers'
import { useAudioFile, useObjectUrl } from './audio-runtime'
import { computeBitrate, formatDuration } from './lib'

/** Everything the tool managed to read out of a file. */
interface MetadataResult {
  container: string
  title?: string
  artist?: string
  album?: string
  year?: string
  genre?: string
  comment?: string
  durationSeconds?: number
  bitrateKbps?: number
  sampleRate?: number
  channels?: number
  bitDepth?: number
  /** Extra rows shown in the detail table. */
  extras: { label: string; value: string }[]
  /** Anything worth telling the user about the file. */
  notes: string[]
}

/**
 * Audio Metadata Viewer — reads the tags a file actually carries.
 *
 * The container is identified from its magic bytes, then the tags are read
 * out of that container: ID3v2 and ID3v1 for MP3, the RIFF `LIST`/`INFO`
 * chunk and `fmt ` chunk for WAV, and the `ilst`/`mvhd` atoms for MP4/M4A.
 * Duration and bitrate come from the container when it states them and from
 * decoding otherwise.
 */
export default function AudioMetadataViewerTool(_props: ToolComponentProps) {
  const { file, decoded, loading, error, select, reset } = useAudioFile()
  const [bytes, setBytes] = useState<Uint8Array | null>(null)
  const [result, setResult] = useState<MetadataResult | null>(null)
  const [readError, setReadError] = useState<string | null>(null)
  const url = useObjectUrl(file)

  // Read the container bytes whenever a new file is chosen.
  useEffect(() => {
    setBytes(null)
    setResult(null)
    setReadError(null)
    if (!file) return
    let cancelled = false
    file
      .arrayBuffer()
      .then((buffer) => {
        if (cancelled) return
        setBytes(new Uint8Array(buffer))
      })
      .catch(() => {
        if (cancelled) return
        setReadError('Could not read the bytes of that file.')
      })
    return () => {
      cancelled = true
    }
  }, [file])

  const analyse = useCallback(async (): Promise<void> => {
    if (!file || !bytes) return
    const container = sniffAudioContainer(bytes) ?? 'Unrecognised container'
    const notes: string[] = []
    const extras: { label: string; value: string }[] = []
    let tags: Id3Tags = {}
    let durationSeconds: number | undefined
    let sampleRate: number | undefined
    let channels: number | undefined
    let bitDepth: number | undefined

    if (container.startsWith('WAV')) {
      const format = parseWavFormat(bytes)
      if (!format) {
        notes.push('The RIFF header was found but its `fmt ` chunk could not be read.')
      } else {
        sampleRate = format.sampleRate
        channels = format.channels
        bitDepth = format.bitsPerSample
        durationSeconds = format.durationSeconds
        extras.push({ label: 'Byte rate', value: `${format.byteRate.toLocaleString()} B/s` })
        extras.push({ label: 'Format tag', value: String(format.formatTag) })
        extras.push({
          label: 'Chunk list',
          value: format.chunks.map((chunk) => chunk.id.trim()).join(', ') || 'none',
        })
      }
      const info = parseRiffInfo(bytes)
      const map: Record<string, keyof Id3Tags> = {
        INAM: 'title',
        IART: 'artist',
        IPRD: 'album',
        ICRD: 'year',
        IGNR: 'genre',
        ICMT: 'comment',
      }
      for (const [key, field] of Object.entries(map)) {
        if (info[key]) tags[field] = info[key]
      }
      if (Object.keys(info).length > 0) {
        extras.push({ label: 'INFO tags', value: Object.keys(info).join(', ') })
      }
    } else if (container.startsWith('MP3')) {
      tags = { ...parseId3v1(bytes), ...parseId3v2(bytes) }
      const hasId3v2 = parseId3v2(bytes).title !== undefined
      notes.push(
        hasId3v2
          ? 'Tags were read from an ID3v2 block at the start of the file.'
          : 'No ID3v2 block was found; only an ID3v1 trailer, if any, was read.',
      )
    } else if (container.startsWith('MP4')) {
      const mp4 = parseMp4Metadata(bytes)
      tags = mapMp4Tags(mp4.tags)
      durationSeconds = mp4.durationSeconds
      if (mp4.brand) extras.push({ label: 'Brand', value: mp4.brand })
      if (mp4.timescale) extras.push({ label: 'Timescale', value: `${mp4.timescale} /s` })
      extras.push({
        label: 'Atoms',
        value: mp4.atoms.map((atom) => atom.type).join(', ') || 'none',
      })
      if (Object.keys(mp4.tags).length === 0) {
        notes.push('The MP4 file has no `ilst` metadata atoms, so it carries no tags.')
      }
    } else {
      notes.push(
        `This tool reads ID3v2 tags (MP3), RIFF chunks (WAV) and MP4 atoms (MP4/M4A). The "${container}" container is not one of those, so no tags were extracted.`,
      )
    }

    // Fall back to the decoder for anything the container did not state.
    if (durationSeconds === undefined && decoded) {
      durationSeconds = decoded.duration
      sampleRate = decoded.sampleRate
      channels = decoded.channelCount
      notes.push('Duration and format came from decoding the audio, because the container did not state them.')
    }

    const bitrate =
      durationSeconds && durationSeconds > 0
        ? computeBitrate(file.size, durationSeconds).kbps
        : undefined

    setResult({
      container,
      title: tags.title,
      artist: tags.artist,
      album: tags.album,
      year: tags.year,
      genre: tags.genre,
      comment: tags.comment,
      durationSeconds,
      bitrateKbps: bitrate,
      sampleRate,
      channels,
      bitDepth,
      extras,
      notes,
    })
  }, [bytes, decoded, file])

  // Re-analyse whenever the inputs change.
  useEffect(() => {
    if (!bytes) return
    void analyse()
  }, [analyse, bytes])

  const json = useMemo(() => {
    if (!result || !file) return ''
    return JSON.stringify(
      {
        fileName: file.name,
        fileSizeBytes: file.size,
        container: result.container,
        title: result.title ?? null,
        artist: result.artist ?? null,
        album: result.album ?? null,
        year: result.year ?? null,
        genre: result.genre ?? null,
        comment: result.comment ?? null,
        durationSeconds: result.durationSeconds ?? null,
        bitrateKbps: result.bitrateKbps === undefined ? null : Math.round(result.bitrateKbps),
        sampleRate: result.sampleRate ?? null,
        channels: result.channels ?? null,
        bitDepth: result.bitDepth ?? null,
      },
      null,
      2,
    )
  }, [file, result])

  return (
    <ToolShell
      inputTitle="Audio file"
      outputTitle="Container metadata"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <FileDrop
            onFiles={(files) => select(files[0] ?? null)}
            accept="audio/*,.mp3,.m4a,.wav,.aiff,.flac,.ogg"
            label="Drop an audio file here"
            hint="ID3v2, WAV and MP4/M4A tags are read"
          />
          {url && (
            <audio
              src={url}
              controls
              aria-label={`Audio file to read the metadata of${file ? `: ${file.name}` : ''}`}
              className="w-full border-2 border-ink bg-white"
              preload="metadata"
            >
              Your browser cannot play this audio file.
            </audio>
          )}
          {loading && <p className="text-sm text-ink-600">Decoding the file…</p>}
          {file && (
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={reset}>
                Reset
              </Button>
              <Button
                variant="dark"
                onClick={() => downloadJson(JSON.parse(json), `${file.name}.metadata.json`)}
                disabled={!json}
              >
                Download JSON
              </Button>
            </div>
          )}
        </>
      }
      output={
        <div aria-live="polite" className="flex flex-col gap-3">
          {error && <ErrorState message={error} />}
          {readError && <ErrorState message={readError} />}
          {result ? (
            <>
              <StatRow>
                <StatBox label="Title" value={result.title ?? '—'} tone="yellow" />
                <StatBox label="Artist" value={result.artist ?? '—'} tone="blue" />
                <StatBox label="Album" value={result.album ?? '—'} tone="coral" />
                <StatBox label="Year" value={result.year ?? '—'} tone="mint" />
              </StatRow>
              <StatRow>
                <StatBox
                  label="Duration"
                  value={result.durationSeconds ? formatDuration(result.durationSeconds) : '—'}
                  tone="yellow"
                />
                <StatBox
                  label="Bitrate"
                  value={result.bitrateKbps ? `${Math.round(result.bitrateKbps)} kbps` : '—'}
                  tone="blue"
                />
                <StatBox
                  label="Sample rate"
                  value={result.sampleRate ? `${result.sampleRate.toLocaleString()} Hz` : '—'}
                  tone="coral"
                />
                <StatBox
                  label="Channels"
                  value={result.channels ? (result.channels === 1 ? 'Mono' : `${result.channels} ch`) : '—'}
                  tone="mint"
                />
              </StatRow>

              <div className="border-2 border-ink bg-card px-3 py-2">
                <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                  Container
                </h3>
                <p className="mt-1 font-mono text-sm">{result.container}</p>
                <p className="mt-1 text-xs text-ink-600">
                  {file ? `${file.name} — ${formatBytes(file.size)}` : ''}
                </p>
                {result.bitDepth !== undefined && (
                  <p className="mt-1 text-xs text-ink-600">{result.bitDepth}-bit samples</p>
                )}
                {result.comment && (
                  <p className="mt-2 break-words text-sm text-ink-700">{result.comment}</p>
                )}
                {result.extras.length > 0 && (
                  <dl className="mt-3 grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {result.extras.map((extra) => (
                      <div key={extra.label} className="min-w-0">
                        <dt className="text-[10px] font-bold uppercase tracking-widest text-ink-400">
                          {extra.label}
                        </dt>
                        <dd className="break-words font-mono text-xs text-ink-700">{extra.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>

              {result.notes.map((note) => (
                <p key={note} className="text-sm text-ink-600">
                  {note}
                </p>
              ))}

              {json && <CopyButton value={json} label="Copy metadata as JSON" size="sm" />}
            </>
          ) : (
            !error &&
            !readError && (
              <p className="text-sm text-ink-400">
                Choose an audio file to read the tags its container holds.
              </p>
            )
          )}
        </div>
      }
    />
  )
}

/** Turn the raw `ilst` field names into the tags this tool shows. */
function mapMp4Tags(raw: Record<string, string>): Id3Tags {
  const tags: Id3Tags = {}
  if (raw.title) tags.title = raw.title
  if (raw.artist) tags.artist = raw.artist
  if (raw.album) tags.album = raw.album
  if (raw.year) tags.year = raw.year
  if (raw.genre) tags.genre = raw.genre
  if (raw.comment) tags.comment = raw.comment
  if (raw.track) tags.track = raw.track
  return tags
}
