import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { addressInCidr, analyzeCidr, analyzeIp } from './lib/ip'
import { deviceLabel, parseUserAgent, USER_AGENT_SAMPLES } from './lib/user-agent'
import { DetailRow, Field, ProblemList, ProblemRow, SubHead } from './shared'

/**
 * The Web category's analysis tools: user agents and IP addresses.
 */
export default function WebAnalysisTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'user-agent-parser':
      return <UserAgentTool />
    case 'ip-address-validator':
      return <IpAddressTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No web analysis tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  6. User-Agent parser                                                       */
/* -------------------------------------------------------------------------- */

function UserAgentTool() {
  const id = useId()
  const [ua, setUa] = useState(USER_AGENT_SAMPLES[0].value)

  const result = useMemo(() => parseUserAgent(ua), [ua])

  const json = useMemo(
    () =>
      JSON.stringify(
        {
          browser: result.browser,
          browserVersion: result.browserVersion,
          engine: result.engine,
          engineVersion: result.engineVersion,
          os: result.os,
          osVersion: result.osVersion,
          device: result.device,
          isBot: result.isBot,
        },
        null,
        2,
      ),
    [result],
  )

  return (
    <ToolShell
      inputTitle="User-agent string"
      outputTitle="Detected client"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <ToolTextArea
            id={id}
            label="User-agent"
            value={ua}
            onChange={setUa}
            rows={6}
            placeholder="Mozilla/5.0 ..."
          />

          <div>
            <SubHead>Samples</SubHead>
            <div className="mt-2 flex flex-wrap gap-2">
              {USER_AGENT_SAMPLES.map((sample) => (
                <Button
                  key={sample.label}
                  size="sm"
                  variant={ua === sample.value ? 'dark' : 'default'}
                  onClick={() => setUa(sample.value)}
                >
                  {sample.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => setUa('')} disabled={ua === ''}>
              Clear
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {ua.trim() === '' ? (
            <EmptyState
              title="Nothing to parse yet"
              description="Paste a user-agent string, or pick one of the samples above."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Browser" value={result.browser} tone="blue" />
                <StatBox label="Version" value={result.browserVersion || '—'} />
                <StatBox label="Engine" value={result.engine} tone="yellow" />
                <StatBox
                  label="Device"
                  value={deviceLabel(result.device)}
                  tone={result.isBot ? 'coral' : 'mint'}
                />
              </StatRow>

              <div>
                <SubHead>Details</SubHead>
                <div className="mt-2">
                  <DetailRow label="Browser" value={result.browser} />
                  <DetailRow label="Version" value={result.browserVersion || 'Unknown'} mono />
                  <DetailRow label="Engine" value={result.engine} />
                  <DetailRow label="Engine version" value={result.engineVersion || '—'} mono />
                  <DetailRow label="Operating system" value={result.os} />
                  <DetailRow label="OS version" value={result.osVersion || 'Unknown'} mono />
                  <DetailRow label="Device type" value={deviceLabel(result.device)} />
                  <DetailRow
                    label="Crawler"
                    value={result.isBot ? 'Yes — this looks like a bot' : 'No'}
                  />
                </div>
              </div>

              {result.notes.length > 0 && (
                <div>
                  <SubHead>Notes</SubHead>
                  <div className="mt-2">
                    <ProblemList>
                      {result.notes.map((note, index) => (
                        <ProblemRow key={index} tone="info">
                          {note}
                        </ProblemRow>
                      ))}
                    </ProblemList>
                  </div>
                </div>
              )}

              <ToolOutput
                value={json}
                emptyMessage="The parsed details appear here."
                downloadName="user-agent.json"
                mime="application/json"
              />
            </>
          )}
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  7. IP address validator                                                    */
/* -------------------------------------------------------------------------- */

function IpAddressTool() {
  const id = useId()
  const [input, setInput] = useState('192.168.1.10')
  const [testAddress, setTestAddress] = useState('')

  const isCidr = input.includes('/')
  const ipResult = useMemo(() => (isCidr ? null : analyzeIp(input)), [input, isCidr])
  const cidrResult = useMemo(() => (isCidr ? analyzeCidr(input) : null), [input, isCidr])

  const containment = useMemo(() => {
    if (!isCidr || testAddress.trim() === '') return null
    return addressInCidr(testAddress, input.trim())
  }, [input, isCidr, testAddress])

  const findings = isCidr ? (cidrResult?.findings ?? []) : (ipResult?.findings ?? [])
  const error = isCidr ? (cidrResult?.error ?? null) : (ipResult?.error ?? null)

  return (
    <ToolShell
      inputTitle="Address"
      outputTitle="Analysis"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <Field
            label="IP address or CIDR block"
            htmlFor={`${id}-address`}
            hint="IPv4 and IPv6 are both supported. Add a prefix such as /24 for a range."
          >
            <input
              id={`${id}-address`}
              className="input font-mono text-[13px]"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="203.0.113.42 or 2001:db8::/32"
            />
          </Field>

          {isCidr && (
            <Field
              label="Test an address against this range"
              htmlFor={`${id}-test`}
              hint="Optional — enter an address to see whether it falls inside the block."
            >
              <input
                id={`${id}-test`}
                className="input font-mono text-[13px]"
                value={testAddress}
                onChange={(e) => setTestAddress(e.target.value)}
                placeholder="203.0.113.7"
              />
            </Field>
          )}

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => setInput('')} disabled={input === ''}>
              Clear
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {error && <ErrorState title="That address is not valid" message={error} />}

          {!error && ipResult?.valid && (
            <>
              <StatRow>
                <StatBox label="Version" value={`IPv${ipResult.version}`} tone="blue" />
                <StatBox label="Valid" value="Yes" tone="mint" />
                <StatBox label="Decimal" value={ipResult.decimal} tone="yellow" />
                <StatBox label="Hex" value={ipResult.hex} />
              </StatRow>
              <div>
                <SubHead>Forms</SubHead>
                <div className="mt-2">
                  <DetailRow label="Normalised" value={ipResult.normalized} mono />
                  {ipResult.expanded !== '' && (
                    <DetailRow label="Expanded" value={ipResult.expanded} mono />
                  )}
                  <DetailRow label="Decimal" value={ipResult.decimal} mono />
                  <DetailRow label="Hexadecimal" value={ipResult.hex} mono />
                  <DetailRow label="Binary" value={ipResult.binary} mono />
                </div>
              </div>
            </>
          )}

          {!error && cidrResult?.valid && (
            <>
              <StatRow>
                <StatBox label="Version" value={`IPv${cidrResult.version}`} tone="blue" />
                <StatBox label="Prefix" value={cidrResult.prefix ?? '—'} tone="yellow" />
                <StatBox label="Total addresses" value={cidrResult.totalAddresses} />
                <StatBox label="Usable hosts" value={cidrResult.usableHosts} tone="mint" />
              </StatRow>
              <div>
                <SubHead>Range</SubHead>
                <div className="mt-2">
                  <DetailRow label="Network" value={cidrResult.network} mono />
                  <DetailRow label="Broadcast" value={cidrResult.broadcast} mono />
                  <DetailRow label="First host" value={cidrResult.firstHost} mono />
                  <DetailRow label="Last host" value={cidrResult.lastHost} mono />
                  <DetailRow label="Prefix" value={cidrResult.mask} mono />
                </div>
              </div>
            </>
          )}

          {containment !== null && (
            <ProblemList>
              <ProblemRow tone={containment ? 'ok' : 'error'}>
                {containment
                  ? `${testAddress.trim()} is inside ${input.trim()}.`
                  : `${testAddress.trim()} is NOT inside ${input.trim()}.`}
              </ProblemRow>
            </ProblemList>
          )}

          {findings.length > 0 && (
            <div>
              <SubHead>Classification</SubHead>
              <div className="mt-2">
                <ProblemList>
                  {findings.map((finding, index) => (
                    <ProblemRow key={index} tone={finding.tone === 'ok' ? 'ok' : finding.tone === 'warn' ? 'warn' : 'info'}>
                      <strong className="font-semibold">{finding.label}</strong> — {finding.detail}
                    </ProblemRow>
                  ))}
                </ProblemList>
              </div>
            </div>
          )}
        </div>
      }
    />
  )
}
