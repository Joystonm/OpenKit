import { useState } from 'react'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob } from '@/utils/download'
import { Notice, SelectField } from './ui'
import { toPem } from './lib/pem'

/**
 * Generate a key pair in the browser.
 *
 * The keys come from the Web Crypto API, so they never touch a server. The
 * public key is exported as a PEM `PUBLIC KEY` block and the private key as a
 * PEM `PRIVATE KEY` block, both of which other tools can read.
 */

type Algorithm = 'rsa-oaep' | 'rsa-pss' | 'ecdsa'

interface GeneratedKey {
  algorithm: Algorithm
  bits: number
  publicPem: string
  privatePem: string
  publicJwk: string
  fingerprint: string
}

const ALGORITHM_OPTIONS: Array<{ value: Algorithm; label: string }> = [
  { value: 'rsa-oaep', label: 'RSA-OAEP — encrypt with a public key' },
  { value: 'rsa-pss', label: 'RSA-PSS — sign with a private key' },
  { value: 'ecdsa', label: 'ECDSA P-256 — a smaller, faster key' },
]

/** The digest used when a key is generated, so it matches the signing tools. */
const DIGEST: AlgorithmIdentifier = 'SHA-256' 

/** A short fingerprint of the public key, so two keys can be compared. */
async function fingerprintOf(spki: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', spki as BufferSource)
  const hex = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  return hex.slice(0, 32).replace(/(.{4})(?=.)/g, '$1 ').toUpperCase()
}

export default function RsaKeyGeneratorTool(_props: ToolComponentProps) {
  const [algorithm, setAlgorithm] = useState<Algorithm>('rsa-oaep')
  const [bits, setBits] = useState(2048)
  const [key, setKey] = useState<GeneratedKey | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const generate = async () => {
    setBusy(true)
    setError(null)
    setKey(null)
    try {
      let pair: CryptoKeyPair
      let keyBits = bits

      if (algorithm === 'ecdsa') {
        keyBits = 256
        pair = (await crypto.subtle.generateKey(
          { name: 'ECDSA', namedCurve: 'P-256' },
          true,
          ['sign', 'verify'],
        )) as CryptoKeyPair
      } else {
        pair = (await crypto.subtle.generateKey(
          {
            name: algorithm,
            modulusLength: bits,
            publicExponent: new Uint8Array([1, 0, 1]),
            hash: DIGEST,
          },
          true,
          algorithm === 'rsa-oaep' ? ['encrypt', 'decrypt'] : ['sign', 'verify'],
        )) as CryptoKeyPair
      }

      const spki = new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey))
      const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey))
      const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey)

      setKey({
        algorithm,
        bits: keyBits,
        publicPem: toPem('PUBLIC KEY', spki),
        privatePem: toPem('PRIVATE KEY', pkcs8),
        publicJwk: JSON.stringify(jwk, null, 2),
        fingerprint: await fingerprintOf(spki),
      })
    } catch (cause) {
      setError(
        cause instanceof Error
          ? `The key could not be generated: ${cause.message}`
          : 'The key could not be generated.',
      )
    } finally {
      setBusy(false)
    }
  }

  const download = (contents: string, filename: string) => {
    downloadBlob(new Blob([contents], { type: 'application/x-pem-file' }), filename)
  }

  return (
    <ToolShell
      inputTitle="Key settings"
      outputTitle="Your keys"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="Algorithm"
            htmlFor="keygen-algorithm"
            value={algorithm}
            onChange={(value) => setAlgorithm(value as Algorithm)}
            options={ALGORITHM_OPTIONS}
          />
          {algorithm !== 'ecdsa' && (
            <SelectField
              label="Key size"
              htmlFor="keygen-bits"
              value={String(bits)}
              onChange={(value) => setBits(Number(value))}
              options={[
                { value: '2048', label: '2048 bits — the everyday choice' },
                { value: '3072', label: '3072 bits — stronger, slower to generate' },
                { value: '4096', label: '4096 bits — strongest, slowest' },
              ]}
            />
          )}
          <div className="sm:col-span-2">
            <Button variant="primary" onClick={() => void generate()} disabled={busy}>
              {busy ? 'Generating…' : 'Generate key pair'}
            </Button>
          </div>
        </div>
      }
      input={
        <>
          <Notice tone="blue">
            The keys are made by the browser&apos;s own Web Crypto API and never leave this
            tab. Nobody — including OpenKit — can see them.
          </Notice>
          <Notice tone="yellow">
            A private key is a secret. Save it somewhere safe and never paste it into a website,
            a chat or a repository. If it is ever exposed, treat it as compromised and generate
            a new one.
          </Notice>
          <p className="hint">
            A key pair is two halves. The <strong>public key</strong> can be given to anyone —
            it is what lets them encrypt to you or check your signature. The{' '}
            <strong>private key</strong> must stay with you.
          </p>
          {error && <ErrorState message={error} onRetry={() => setError(null)} />}
        </>
      }
      output={
        <>
          {key && (
            <>
              <StatRow>
                <StatBox label="Algorithm" value={key.algorithm.toUpperCase()} tone="yellow" />
                <StatBox label="Key size" value={`${key.bits} bits`} tone="blue" />
                <StatBox label="Fingerprint" value={key.fingerprint} tone="mint" />
                <StatBox label="Format" value="PEM + JWK" />
              </StatRow>

              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold uppercase tracking-widest">
                    Public key
                  </h3>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void navigator.clipboard?.writeText(key.publicPem)}
                    >
                      Copy
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => download(key.publicPem, 'public-key.pem')}
                    >
                      Download
                    </Button>
                  </div>
                </div>
                <pre className="max-h-48 overflow-auto border-2 border-ink bg-card p-3 font-mono text-[11px]">
                  {key.publicPem}
                </pre>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold uppercase tracking-widest">
                    Private key
                  </h3>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void navigator.clipboard?.writeText(key.privatePem)}
                    >
                      Copy
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => download(key.privatePem, 'private-key.pem')}
                    >
                      Download
                    </Button>
                  </div>
                </div>
                <pre className="max-h-48 overflow-auto border-2 border-ink bg-card p-3 font-mono text-[11px]">
                  {key.privatePem}
                </pre>
              </div>

              <details className="border-2 border-ink bg-card p-3">
                <summary className="cursor-pointer font-display text-sm font-bold">
                  Public key as JWK
                </summary>
                <pre className="mt-2 overflow-auto font-mono text-[11px]">{key.publicJwk}</pre>
              </details>
            </>
          )}
          {!key && !error && (
            <p className="text-sm text-ink-600">
              Choose an algorithm and generate a key pair. Nothing is sent anywhere — the
              browser does all the work.
            </p>
          )}
        </>
      }
    />
  )
}
