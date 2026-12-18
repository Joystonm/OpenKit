import { useEffect, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { FileDrop } from '@/components/tools/FileDrop'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { downloadBlob, formatBytes, readFileAsArrayBuffer } from '@/utils/download'
import type { ToolComponentProps } from '@/types/tool'
import {
  emptyTags,
  id3v1Length,
  looksLikeMp3,
  readId3,
  writeId3,
  type Id3Tags,
} from './lib/id3'

/**
 * Audio Tag Editor — reads and writes the tags of an MP3.
 *
 * The file is copied byte for byte with a new ID3v2.4 tag in front of it. Any
 * frame the tool does not manage, album art among them, is carried over
 * untouched.
 */

/** The fields the tool edits. */
const FIELDS: { key: keyof Id3Tags; label: string; placeholder: string }[] = [
  { key: 'title', label: 'Title', placeholder: 'Song title' },
  { key: 'artist', label: 'Artist', placeholder: 'Performing artist' },
  { key: 'album', label: 'Album', placeholder: 'Album name' },
  { key: 'albumArtist', label: 'Album artist', placeholder: 'Band or group' },
  { key: 'year', label: 'Year', placeholder: '2026' },
  { key: 'track', label: 'Track number', placeholder: '4' },
  { key: 'genre', label: 'Genre', placeholder: 'Genre' },
  { key: 'comment', label: 'Comment', placeholder: 'A note about the file' },
]

/** A short list of the genres people actually use. */
const GENRES = [
  'Blues',
  'Classical',
  'Country',
  'Dance',
  'Electronic',
  'Folk',
  'Hip hop',
  'Jazz',
  'Metal',
  'Pop',
  'Punk',
  'R&B',
  'Rock',
  'Soul',
  'Soundtrack',
  'Spoken word',
]

interface Loaded {
  name: string
  size: number
  bytes: Uint8Array
  tags: Id3Tags
  version: string | null
  artwork: boolean
  legacyTag: boolean
}

export default function AudioTagEditorTool(_props: ToolComponentProps) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [tags, setTags] = useState<Id3Tags>(emptyTags())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [outError, setOutError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setSaved(false)
  }, [tags])

  const accept = async (files: File[]) => {
    const incoming = files[0]
    if (!incoming) return
    setBusy(true)
    setError(null)
    setOutError(null)
    setSaved(false)
    try {
      const buffer = await readFileAsArrayBuffer(incoming)
      const bytes = new Uint8Array(buffer)
      if (!looksLikeMp3(bytes, incoming.name)) {
        setError(
          'This is not an MP3 file. ID3 tags belong at the front of an MP3, and putting one in front of any other format would break the file, so nothing was changed.',
        )
        setLoaded(null)
        return
      }
      const info = readId3(bytes)
      setLoaded({
        name: incoming.name,
        size: incoming.size,
        bytes,
        tags: info?.tags ?? emptyTags(),
        version: info?.version ?? null,
        artwork: info?.artwork ?? false,
        legacyTag: id3v1Length(bytes) > 0,
      })
      setTags(info?.tags ?? emptyTags())
    } catch (e) {
      setLoaded(null)
      setError(e instanceof Error ? e.message : 'Could not read that file.')
    } finally {
      setBusy(false)
    }
  }

  const save = () => {
    if (!loaded) return
    try {
      const bytes = writeId3(loaded.bytes, tags)
      const blob = new Blob([bytes as BlobPart], { type: 'audio/mpeg' })
      const name = loaded.name.replace(/\.mp3$/i, '') || 'track'
      downloadBlob(blob, `${name}-tagged.mp3`)
      setSaved(true)
    } catch (e) {
      setOutError(e instanceof Error ? e.message : 'Could not write the tags.')
    }
  }

  const reset = () => {
    setLoaded(null)
    setTags(emptyTags())
    setError(null)
    setOutError(null)
    setSaved(false)
  }

  const setField = (key: keyof Id3Tags, value: string) => {
    setTags((current) => ({ ...current, [key]: value }))
  }

  const changed = loaded
    ? (Object.keys(tags) as (keyof Id3Tags)[]).some(
        (key) => tags[key].trim() !== loaded.tags[key].trim(),
      )
    : false

  return (
    <ToolShell
      inputTitle="MP3 file"
      outputTitle="Tagged file"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => void accept(files)}
            accept=".mp3,audio/mpeg"
            label="Drop an MP3 file here"
            hint="the tags are read and written in your browser"
            disabled={busy}
          />

          {loaded && (
            <div className="border-2 border-ink bg-card p-3">
              <p className="font-display text-[11px] font-bold uppercase tracking-widest">
                {loaded.name}
              </p>
              <p className="mt-1 font-mono text-[12px] text-ink-600">
                {formatBytes(loaded.size)} ·{' '}
                {loaded.version ? `ID3v${loaded.version}` : 'no ID3 tag'}
                {loaded.artwork ? ' · has artwork' : ''}
                {loaded.legacyTag ? ' · has an old ID3v1 tag' : ''}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={save} disabled={!loaded || !changed}>
              {saved ? 'Downloaded' : 'Save the tags'}
            </Button>
            <Button variant="ghost" onClick={reset} disabled={busy}>
              Reset
            </Button>
          </div>

          {busy && <p className="text-sm text-ink-600">Reading the file…</p>}
          {saved && (
            <p className="border-2 border-ink bg-accent-mint px-3 py-2 text-sm">
              The tagged file has been downloaded. Your original file was not changed.
            </p>
          )}
        </>
      }
      output={
        <>
          {error && <ErrorState message={error} />}
          {outError && <ErrorState message={outError} />}

          {loaded ? (
            <>
              <StatRow>
                <StatBox label="Tag version" value={loaded.version ?? 'none'} tone="yellow" />
                <StatBox label="Artwork" value={loaded.artwork ? 'Yes' : 'No'} tone="blue" />
                <StatBox
                  label="Old ID3v1"
                  value={loaded.legacyTag ? 'Yes' : 'No'}
                  tone="coral"
                />
                <StatBox label="Size" value={formatBytes(loaded.size)} tone="mint" />
              </StatRow>

              <div className="flex flex-col gap-3">
                {FIELDS.map((field) => (
                  <div key={field.key} className="min-w-0">
                    <label className="label" htmlFor={`tag-${field.key}`}>
                      {field.label}
                    </label>
                    <input
                      id={`tag-${field.key}`}
                      type="text"
                      className="input"
                      value={tags[field.key]}
                      placeholder={field.placeholder}
                      onChange={(event) => setField(field.key, event.target.value)}
                    />
                  </div>
                ))}

                <div className="min-w-0">
                  <span className="label">Common genres</span>
                  <div className="flex flex-wrap gap-1">
                    {GENRES.map((genre) => (
                      <Button
                        key={genre}
                        size="sm"
                        variant={tags.genre === genre ? 'primary' : 'secondary'}
                        onClick={() => setField('genre', genre)}
                        aria-pressed={tags.genre === genre}
                      >
                        {genre}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <p className="border-2 border-ink bg-accent-blue/20 px-3 py-2 text-[12px] leading-relaxed">
                The audio data is copied byte for byte; only the tag in front of it is rewritten,
                as ID3v2.4. Frames the tool does not manage — album art, for instance — are kept
                exactly as they were.{' '}
                {loaded.legacyTag
                  ? 'This file also carries an old ID3v1 tag at the end; it is removed, because two sets of tags can disagree with each other.'
                  : ''}
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-400">
              Choose an MP3 to read the tags it already has, then edit them and download the
              result.
            </p>
          )}
        </>
      }
    />
  )
}
