import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField } from './ui'
import { randomInt } from './random-lib'

type Version = 'ipv4' | 'ipv6'
type V4Range = 'private' | 'public' | 'any'

const RANGE_OPTIONS: { value: V4Range; label: string }[] = [
  { value: 'private', label: 'Private (10/8, 172.16/12, 192.168/16)' },
  { value: 'public', label: 'Public (globally routable)' },
  { value: 'any', label: 'Any address' },
]

/** True when the four octets fall inside a globally routable block. */
function isPublicV4(a: number, b: number, c: number): boolean {
  if (a === 0 || a === 10 || a === 127) return false
  if (a === 100 && b >= 64 && b <= 127) return false // carrier-grade NAT
  if (a === 169 && b === 254) return false // link-local
  if (a === 172 && b >= 16 && b <= 31) return false // private
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false // IETF protocol assignments
  if (a === 192 && b === 168) return false // private
  if (a === 198 && (b === 18 || b === 19)) return false // benchmarking
  if (a === 198 && b === 51 && c === 100) return false // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return false // TEST-NET-3
  if (a >= 224) return false // multicast and reserved
  return true
}

/** Generate a random IPv4 address in the requested range. */
export function makeIpv4(range: V4Range): string {
  if (range === 'private') {
    const choice = randomInt(3)
    if (choice === 0) return `10.${randomInt(256)}.${randomInt(256)}.${1 + randomInt(254)}`
    if (choice === 1) return `172.${16 + randomInt(16)}.${randomInt(256)}.${1 + randomInt(254)}`
    return `192.168.${randomInt(256)}.${1 + randomInt(254)}`
  }

  if (range === 'public') {
    for (;;) {
      const a = randomInt(256)
      const b = randomInt(256)
      const c = randomInt(256)
      if (isPublicV4(a, b, c)) {
        return `${a}.${b}.${c}.${1 + randomInt(254)}`
      }
    }
  }

  return `${randomInt(256)}.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`
}

/** Generate a random IPv6 address in the usual expanded form. */
export function makeIpv6(): string {
  const groups: string[] = []
  // The first group sits in 2000::/3, the global unicast range.
  groups.push((0x2000 + randomInt(0x2000)).toString(16).padStart(4, '0'))
  for (let i = 1; i < 8; i++) {
    groups.push(randomInt(65536).toString(16).padStart(4, '0'))
  }
  return groups.join(':')
}

/**
 * Generate random IP addresses.
 *
 * These are syntactically valid addresses, not addresses confirmed to be in
 * use by anyone.
 */
export default function IpAddressGeneratorTool(_props: ToolComponentProps) {
  const [version, setVersion] = useState<Version>('ipv4')
  const [range, setRange] = useState<V4Range>('private')
  const [count, setCount] = useState(6)
  const [addresses, setAddresses] = useState<string[]>([])

  const generate = () => {
    const next: string[] = []
    for (let i = 0; i < count; i++) {
      next.push(version === 'ipv4' ? makeIpv4(range) : makeIpv6())
    }
    setAddresses(next)
  }

  const reset = () => {
    setVersion('ipv4')
    setRange('private')
    setCount(6)
    setAddresses([])
  }

  const output = addresses.join('\n')

  return (
    <ToolShell
      inputTitle="Options"
      outputTitle="IP addresses"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="IP version"
            htmlFor="ipg-version"
            value={version}
            onChange={setVersion}
            options={[
              { value: 'ipv4', label: 'IPv4' },
              { value: 'ipv6', label: 'IPv6' },
            ]}
          />

          {version === 'ipv4' && (
            <SelectField
              label="Range"
              htmlFor="ipg-range"
              value={range}
              onChange={setRange}
              options={RANGE_OPTIONS}
            />
          )}

          <RangeField
            label="How many"
            htmlFor="ipg-count"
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
            The addresses are assembled from random numbers and are syntactically valid. Nothing is
            probed, no host is looked up, and no address is confirmed to be in use by anyone.
          </Notice>
        </>
      }
      output={
        <>
          {addresses.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create IP addresses.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-1.5">
                {addresses.map((address, index) => (
                  <li
                    key={`${index}-${address}`}
                    className="flex items-center gap-2 border-2 border-ink bg-card px-2 py-1.5"
                  >
                    <span className="w-6 shrink-0 border-2 border-ink bg-accent-yellow px-1 text-center font-mono text-[10px] font-bold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[13px]">{address}</span>
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Addresses" value={addresses.length} tone="yellow" />
                <StatBox label="Version" value={version.toUpperCase()} tone="blue" />
                <StatBox
                  label="Range"
                  value={version === 'ipv4' ? range : 'global unicast'}
                  tone="mint"
                />
                <StatBox
                  label="Bits"
                  value={version === 'ipv4' ? 32 : 128}
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="ip-addresses.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
