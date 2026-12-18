import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput, ToolInput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import { SHA_ALGORITHMS, crc32, md5, shaHex, toHex } from './lib/hashes'
import { ResetButton, ToolError } from './ui'

/**
 * Identifier and checksum tools: UUID v4 generation and hash digests.
 *
 * The SHA family uses the browser's Web Crypto API; MD5 and CRC-32 are
 * implemented locally so nothing ever leaves the machine.
 */

/** Generate a random v4 UUID, falling back when `randomUUID` is missing. */
function randomUuid(): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID()
  }
  const bytes = new Uint8Array(16)
  if (cryptoApi?.getRandomValues) {
    cryptoApi.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export default function DeveloperHashTool({ tool }: ToolComponentProps) {
  const [source, setSource] = useState('')
  const [uuidCount, setUuidCount] = useState('5')
  const [uuids, setUuids] = useState<string[]>([])
  const [shaResults, setShaResults] = useState<Record<string, string>>({})
  const [shaError, setShaError] = useState<string | null>(null)

  // The SHA family is asynchronous, so the digests are recomputed in an effect.
  useEffect(() => {
    let cancelled = false
    if (source === '') {
      setShaResults({})
      setShaError(null)
      return () => {
        cancelled = true
      }
    }
    void (async () => {
      try {
        const bytes = new TextEncoder().encode(source)
        const next: Record<string, string> = {}
        for (const algorithm of SHA_ALGORITHMS) {
          next[algorithm] = await shaHex(algorithm, bytes)
        }
        if (!cancelled) {
          setShaResults(next)
          setShaError(null)
        }
      } catch (error) {
        if (!cancelled) {
          setShaResults({})
          setShaError(
            error instanceof Error ? error.message : 'The digests could not be computed.',
          )
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [source])

  const localDigests = useMemo(() => {
    if (source === '') return null
    const bytes = new TextEncoder().encode(source)
    const crc = crc32(bytes)
    return {
      md5: toHex(md5(bytes)),
      crc32: crc.toString(16).padStart(8, '0').toUpperCase(),
      crc32Decimal: String(crc),
    }
  }, [source])

  const digestRows = useMemo(() => {
    if (!localDigests) return []
    const rows: Array<{ algorithm: string; value: string }> = [
      { algorithm: 'MD5', value: localDigests.md5 },
      ...SHA_ALGORITHMS.map((algorithm) => ({
        algorithm,
        value: shaResults[algorithm] ?? 'computing…',
      })),
      { algorithm: 'CRC-32', value: localDigests.crc32 },
    ]
    return rows
  }, [localDigests, shaResults])

  switch (tool.id) {
    case 'uuid-generator': {
      const count = Math.max(1, Math.min(100, Number.parseInt(uuidCount, 10) || 1))
      const uuidText = uuids.join('\n')
      return (
        <ToolShell
          inputTitle="Options"
          outputTitle="UUIDs"
          input={
            <>
              <ToolInput
                label="How many UUIDs"
                id="uuid-generator-count"
                value={uuidCount}
                onChange={setUuidCount}
                type="number"
                hint="Between 1 and 100."
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-md btn-primary"
                  onClick={() => setUuids(Array.from({ length: count }, () => randomUuid()))}
                >
                  Generate
                </button>
                <ResetButton
                  onClick={() => {
                    setUuids([])
                    setUuidCount('5')
                  }}
                  label="Clear"
                />
              </div>
              <p className="hint">
                Version 4 UUIDs are built from random bytes with the version and variant bits set
                correctly. The randomness comes from the browser's cryptographic RNG.
              </p>
            </>
          }
          output={
            <>
              <StatRow>
                <StatBox label="Generated" value={uuids.length} tone="yellow" />
                <StatBox label="Version" value="4 (random)" tone="blue" />
              </StatRow>
              <ToolOutput
                value={uuidText}
                downloadName="uuids.txt"
                mime="text/plain;charset=utf-8"
                emptyMessage="Press Generate to create UUIDs."
              />
            </>
          }
        />
      )
    }

    case 'hash-generator': {
      const plainText = digestRows
        .map((row) => `${row.algorithm}\t${row.value}`)
        .join('\n')
      return (
        <ToolShell
          inputTitle="Text"
          outputTitle="Digests"
          input={
            <>
              <ToolTextArea
                label="Text to hash"
                id="hash-generator-input"
                value={source}
                onChange={setSource}
                rows={10}
                placeholder="Hello, world!"
                hint="The text is encoded as UTF-8 and hashed locally. Nothing is uploaded."
              />
              <ResetButton onClick={() => setSource('')} />
            </>
          }
          output={
            <>
              {shaError && <ToolError message={shaError} />}
              {!shaError && !localDigests && (
                <EmptyState
                  title="Nothing to hash yet"
                  description="Paste some text on the left to see its digests."
                />
              )}
              {!shaError && localDigests && (
                <>
                  <StatRow>
                    <StatBox label="Bytes" value={new TextEncoder().encode(source).length} tone="blue" />
                    <StatBox label="Algorithms" value={digestRows.length} tone="yellow" />
                    <StatBox label="MD5" value={`${localDigests.md5.slice(0, 8)}…`} tone="mint" />
                    <StatBox label="CRC-32" value={localDigests.crc32Decimal} />
                  </StatRow>
                  <Panel title="Digests">
                    <ul className="flex flex-col gap-3">
                      {digestRows.map((row) => (
                        <li key={row.algorithm} className="min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                              {row.algorithm}
                            </span>
                            <CopyButton value={row.value} label="Copy" size="sm" variant="ghost" />
                          </div>
                          <p className="mt-1 break-all font-mono text-[13px]">{row.value}</p>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                  <ToolOutput
                    value={plainText}
                    downloadName="hashes.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Paste text on the left to hash it."
                  />
                </>
              )}
            </>
          }
        />
      )
    }

    default:
      return (
        <ToolShell
          input={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
          output={
            <EmptyState title="Unknown tool" description="This developer tool is not implemented." />
          }
        />
      )
  }
}
