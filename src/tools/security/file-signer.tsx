import { useState } from 'react'
import { FileDrop } from '@/components/tools/FileDrop'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, formatBytes } from '@/utils/download'
import { Notice, SelectField, TextAreaField, TextField } from './ui'
import { fromPem } from './lib/pem'
import { toBase64, utf8ToBytes } from './crypto-lib'

/**
 * Sign a file and check a signature.
 *
 * The signature is detached: it covers the exact bytes of the file and is
 * stored separately, alongside a manifest that records the file's digest.
 */

type Mode = 'sign' | 'verify'
type Algorithm = 'hmac-sha256' | 'rsa-pss-sha256' | 'ecdsa-sha256'

interface Manifest {
  algorithm: string
  /** The SHA-256 digest of the exact bytes that were signed. */
  digest: string
  /** When the signature was made, as an ISO string. */
  signedAt: string
  /** The name of the file that was signed, if there was one. */
  fileName: string | null
  /** The base64 signature. */
  signature: string
}

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')

export default function FileSignerTool(_props: ToolComponentProps) {
  const [mode, setMode] = useState<Mode>('sign')
  const [algorithm, setAlgorithm] = useState<Algorithm>('hmac-sha256')
  const [secret, setSecret] = useState('')
  const [privateKeyPem, setPrivateKeyPem] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [text, setText] = useState('')
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [verifyManifest, setVerifyManifest] = useState('')
  const [verifyResult, setVerifyResult] = useState<string | null>(null)
  const [verifyOk, setVerifyOk] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /** The bytes that will be signed: the file if there is one, else the text. */
  const payload = async (): Promise<Uint8Array> => {
    if (file) {
      const buffer = await file.arrayBuffer()
      return new Uint8Array(buffer)
    }
    return utf8ToBytes(text)
  }

  const readFile = (files: File[]) => {
    const next = files[0]
    if (!next) return
    setFile(next)
    setError(null)
  }

  const importPrivateKey = async (pem: string) => {
    const parsed = fromPem(pem)
    if (!parsed) throw new Error('That does not look like a PEM private key.')
    if (parsed.label !== 'PRIVATE KEY') {
      throw new Error(
        `Expected a "PRIVATE KEY" block (PKCS#8). This one is labelled "${parsed.label}".`,
      )
    }
    const name = algorithm === 'ecdsa-sha256' ? 'ECDSA' : 'RSA-PSS'
    return crypto.subtle.importKey(
      'pkcs8',
      parsed.der as BufferSource,
      { name, hash: 'SHA-256' },
      false,
      ['sign'],
    )
  }

  const sign = async () => {
    setBusy(true)
    setError(null)
    setManifest(null)
    try {
      const bytes = await payload()
      if (bytes.length === 0) {
        throw new Error('Choose a file or type some text to sign.')
      }

      let signature: ArrayBuffer
      if (algorithm === 'hmac-sha256') {
        if (!secret) throw new Error('Enter the shared secret.')
        const key = await crypto.subtle.importKey(
          'raw',
          utf8ToBytes(secret) as BufferSource,
          { name: 'HMAC', hash: 'SHA-256' },
          false,
          ['sign'],
        )
        signature = await crypto.subtle.sign('HMAC', key, bytes as BufferSource)
      } else {
        if (!privateKeyPem.trim()) throw new Error('Paste the private key.')
        const key = await importPrivateKey(privateKeyPem)
        const params: EcdsaParams | RsaPssParams =
          algorithm === 'ecdsa-sha256'
            ? { name: 'ECDSA', hash: 'SHA-256' }
            : { name: 'RSA-PSS', saltLength: 32 }
        signature = await crypto.subtle.sign(
          params,
          key,
          bytes as BufferSource,
        )
      }

      const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource)
      const result: Manifest = {
        algorithm,
        digest: toHex(new Uint8Array(digest)),
        signedAt: new Date().toISOString(),
        fileName: file?.name ?? null,
        signature: toBase64(new Uint8Array(signature)),
      }
      setManifest(result)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The file could not be signed.')
    } finally {
      setBusy(false)
    }
  }

  const verify = async () => {
    setBusy(true)
    setError(null)
    setVerifyOk(null)
    setVerifyResult(null)
    try {
      const parsed = JSON.parse(verifyManifest) as Manifest
      if (!parsed || typeof parsed.signature !== 'string' || !parsed.digest) {
        throw new Error('The manifest is not in the format this tool writes.')
      }

      const bytes = await payload()
      const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource)
      const digestHex = toHex(new Uint8Array(digest))

      if (digestHex !== parsed.digest) {
        setVerifyOk(false)
        setVerifyResult(
          'The content no longer matches the digest in the manifest — the file or text has been changed since it was signed.',
        )
        return
      }

      let valid = false
      if (parsed.algorithm === 'hmac-sha256') {
        if (!secret) throw new Error('Enter the shared secret.')
        const key = await crypto.subtle.importKey(
          'raw',
          utf8ToBytes(secret) as BufferSource,
          { name: 'HMAC', hash: 'SHA-256' },
          false,
          ['verify'],
        )
        valid = await crypto.subtle.verify(
          'HMAC',
          key,
          fromBase64Bytes(parsed.signature) as BufferSource,
          bytes as BufferSource,
        )
      } else {
        const publicPem = privateKeyPem.trim()
        if (!publicPem) {
          throw new Error('Paste the public key that matches the signature.')
        }
        const parsedKey = fromPem(publicPem)
        if (!parsedKey || parsedKey.label !== 'PUBLIC KEY') {
          throw new Error('That does not look like a PEM public key.')
        }
        const name = parsed.algorithm === 'ecdsa-sha256' ? 'ECDSA' : 'RSA-PSS'
        const key = await crypto.subtle.importKey(
          'spki',
          parsedKey.der as BufferSource,
          { name, hash: 'SHA-256' },
          false,
          ['verify'],
        )
        const params: EcdsaParams | RsaPssParams =
          parsed.algorithm === 'ecdsa-sha256'
            ? { name: 'ECDSA', hash: 'SHA-256' }
            : { name: 'RSA-PSS', saltLength: 32 }
        valid = await crypto.subtle.verify(
          params,
          key,
          fromBase64Bytes(parsed.signature) as BufferSource,
          bytes as BufferSource,
        )
      }

      setVerifyOk(valid)
      setVerifyResult(
        valid
          ? 'The signature is valid and the content is unchanged.'
          : 'The signature does not match this content. Either the content was changed or the key is not the one that made the signature.',
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The signature could not be checked.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ToolShell
      inputTitle="Content"
      outputTitle="Signature"
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="card-brutal grid gap-3 p-4 sm:grid-cols-2">
          <SelectField
            label="What do you want to do"
            htmlFor="signer-mode"
            value={mode}
            onChange={(value) => setMode(value as Mode)}
            options={[
              { value: 'sign', label: 'Sign content' },
              { value: 'verify', label: 'Verify a signature' },
            ]}
          />
          <SelectField
            label="Algorithm"
            htmlFor="signer-algorithm"
            value={algorithm}
            onChange={(value) => setAlgorithm(value as Algorithm)}
            options={[
              { value: 'hmac-sha256', label: 'HMAC-SHA256 — shared secret' },
              { value: 'rsa-pss-sha256', label: 'RSA-PSS-SHA256 — private key' },
              { value: 'ecdsa-sha256', label: 'ECDSA P-256 — private key' },
            ]}
          />
          {algorithm === 'hmac-sha256' ? (
            <TextField
              label="Shared secret"
              htmlFor="signer-secret"
              value={secret}
              onChange={setSecret}
              type="password"
              placeholder="A passphrase both sides know"
            />
          ) : (
            <TextAreaField
              label={mode === 'sign' ? 'Private key (PEM)' : 'Public key (PEM)'}
              htmlFor="signer-key"
              value={privateKeyPem}
              onChange={setPrivateKeyPem}
              rows={5}
              placeholder="-----BEGIN …-----"
            />
          )}
        </div>
      }
      input={
        <>
          <FileDrop
            onFiles={readFile}
            label="Drop the file to sign"
            hint="Or leave the file empty and type text instead."
          />
          {file && (
            <p className="font-mono text-[11px] text-ink-600">
              {file.name} · {formatBytes(file.size)}
            </p>
          )}
          <TextAreaField
            label="Text"
            htmlFor="signer-text"
            value={text}
            onChange={setText}
            rows={5}
            placeholder="Text to sign, when no file is chosen"
          />

          {mode === 'verify' && (
            <TextAreaField
              label="Manifest"
              htmlFor="signer-manifest"
              value={verifyManifest}
              onChange={setVerifyManifest}
              rows={5}
              placeholder='{"algorithm":"hmac-sha256","digest":"…","signature":"…"}'
            />
          )}

          <div className="flex flex-wrap gap-2">
            {mode === 'sign' ? (
              <Button variant="primary" onClick={() => void sign()} disabled={busy}>
                {busy ? 'Signing…' : 'Sign'}
              </Button>
            ) : (
              <Button variant="primary" onClick={() => void verify()} disabled={busy}>
                {busy ? 'Checking…' : 'Verify signature'}
              </Button>
            )}
          </div>

          {error && <ErrorState message={error} onRetry={() => setError(null)} />}
        </>
      }
      output={
        <>
          {mode === 'sign' && manifest && (
            <>
              <StatRow>
                <StatBox label="Algorithm" value={manifest.algorithm} tone="yellow" />
                <StatBox label="Digest" value={`${manifest.digest.slice(0, 16)}…`} tone="mint" />
                <StatBox label="Signed" value={manifest.signedAt.slice(0, 19).replace('T', ' ')} />
                <StatBox label="File" value={manifest.fileName ?? 'Text'} tone="blue" />
              </StatRow>
              <pre className="max-h-56 overflow-auto border-2 border-ink bg-card p-3 font-mono text-[11px]">
                {JSON.stringify(manifest, null, 2)}
              </pre>
              <Button
                variant="secondary"
                onClick={() =>
                  downloadBlob(
                    new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }),
                    `${manifest.fileName ? manifest.fileName.replace(/\.[^.]+$/, '') : 'signature'}.signature.json`,
                  )
                }
              >
                Download the manifest
              </Button>
            </>
          )}

          {mode === 'verify' && verifyResult && (
            <>
              <div
                className={`border-2 border-ink p-3 text-[13px] leading-relaxed ${
                  verifyOk ? 'bg-accent-mint/40' : 'bg-accent-coral/30'
                }`}
              >
                <strong>{verifyOk ? 'Valid.' : 'Not valid.'}</strong> {verifyResult}
              </div>
              {verifyOk && (
                <StatRow>
                  <StatBox label="Content" value="Unchanged" tone="mint" />
                  <StatBox label="Signature" value="Valid" tone="mint" />
                </StatRow>
              )}
            </>
          )}

          <Notice tone="yellow">
            A signature proves two things and nothing more: the content has not changed, and it
            was signed by whoever holds the private key. It is not a certificate, it is not a
            legal e-signature, and it does not prove who that person is. Anyone who has the
            public key can run this same check.
          </Notice>
        </>
      }
    />
  )
}

/** Decode base64 text into bytes. */
function fromBase64Bytes(text: string): Uint8Array {
  const binary = atob(text)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i)
  return out
}
