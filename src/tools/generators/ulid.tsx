import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField } from './ui'
import { randomBytes } from './random-lib'

/**
 * Crockford base32 — the alphabet ULIDs use.
 *
 * It has no I, L, O or U, so a ULID cannot be misread as a 1 or 0.
 */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** The timestamp half of a ULID is 48 bits — 10 base32 characters. */
const TIME_LENGTH = 10

/** The random half of a ULID is 80 bits — 16 base32 characters. */
const RANDOM_LENGTH = 16

/** 16 base32 characters carry 80 bits, which is 10 bytes of randomness. */
const RANDOM_BYTES = (RANDOM_LENGTH * 5) / 8

/** Encode a number as `length` Crockford base32 characters. */
function encodeBase32(value: number, length: number): string {
  let out = ''
  let remaining = value
  for (let i = length - 1; i >= 0; i--) {
    out = CROCKFORD[remaining % 32] + out
    remaining = Math.floor(remaining / 32)
  }
  return out
}

/**
 * Encode bytes as Crockford base32, most significant bit first.
 *
 * The random half of a ULID is 80 bits, which is more than a JavaScript
 * number can carry exactly, so the bytes are shifted bit by bit instead of
 * being folded into a single integer.
 */
function encodeBytes32(bytes: Uint8Array): string {
  let out = ''
  let bits = 0
  let value = 0

  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += CROCKFORD[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }

  if (bits > 0) out += CROCKFORD[(value << (5 - bits)) & 31]
  return out
}

/** Add one to a big-endian byte string. */
function incrementBytes(bytes: Uint8Array): Uint8Array {
  const out = bytes.slice()
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i] < 255) {
      out[i]++
      return out
    }
    out[i] = 0
  }
  return out
}

/** The randomness carried over from the previous ULID, for monotonic output. */
let previousRandom: Uint8Array | null = null
let previousTimestamp = -1

/**
 * Create a ULID.
 *
 * A ULID is a 48-bit millisecond timestamp followed by 80 bits of randomness,
 * encoded as 26 Crockford base32 characters. Sorting the strings sorts them
 * chronologically.
 */
export function makeUlid(timestamp: number = Date.now()): string {
  const time = encodeBase32(timestamp, TIME_LENGTH)

  let random: Uint8Array
  if (timestamp === previousTimestamp && previousRandom) {
    // Within the same millisecond, step the random part up by one so ULIDs
    // stay sortable in the order they were created.
    random = incrementBytes(previousRandom)
  } else {
    random = randomBytes(RANDOM_BYTES)
  }

  previousTimestamp = timestamp
  previousRandom = random

  return time + encodeBytes32(random)
}

/**
 * Generate ULIDs — lexicographically sortable identifiers.
 */
export default function UlidGeneratorTool(_props: ToolComponentProps) {
  const [count, setCount] = useState(5)
  const [ulids, setUlids] = useState<string[]>([])

  const generate = () => {
    const next: string[] = []
    for (let i = 0; i < count; i++) next.push(makeUlid())
    setUlids(next)
  }

  const reset = () => {
    setCount(5)
    setUlids([])
  }

  const output = ulids.join('\n')

  return (
    <ToolShell
      inputTitle="Options"
      outputTitle="ULIDs"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="How many"
            htmlFor="uld-count"
            min={1}
            max={50}
            value={count}
            onChange={setCount}
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="blue">
            A ULID is a 48-bit millisecond timestamp plus 80 bits of randomness, written as 26
            Crockford base32 characters. The timestamp comes from the clock in this tab and the
            random part from <code className="font-mono">crypto.getRandomValues</code>.
          </Notice>
        </>
      }
      output={
        <>
          {ulids.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create ULIDs.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {ulids.map((ulid, index) => (
                  <li
                    key={`${index}-${ulid}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{ulid}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="ULIDs" value={ulids.length} tone="yellow" />
                <StatBox label="Length" value={26} hint="characters" tone="blue" />
                <StatBox label="Timestamp" value="48" hint="bits (ms)" tone="mint" />
                <StatBox label="Randomness" value="80" hint="bits" />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="ulids.txt" label="Download .txt" size="sm" />
              </div>

              <Notice tone="yellow">
                Because the timestamp leads, ULIDs sort in creation order as plain strings. That also
                means the creation time is readable from the identifier itself.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
