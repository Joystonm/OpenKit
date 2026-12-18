import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, TextAreaField } from './ui'
import { parseCertificate, type CertificateInfo } from './cert-parse'

/** Format a date as `2026-01-31 09:15:00 UTC`. */
function formatDate(date: Date): string {
  const iso = date.toISOString()
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)} UTC`
}

/**
 * Read the validity window out of a pasted X.509 certificate.
 *
 * The certificate is parsed locally with a small ASN.1 reader — nothing is
 * uploaded and no revocation or trust service is contacted.
 */
export default function CertificateExpiryCheckerTool(_props: ToolComponentProps) {
  const [pem, setPem] = useState('')
  const [info, setInfo] = useState<CertificateInfo | null>(null)
  const [error, setError] = useState<string | null>(null)

  const inspect = async () => {
    if (!pem.trim()) {
      setError('Paste a PEM certificate first.')
      setInfo(null)
      return
    }
    setError(null)
    try {
      setInfo(await parseCertificate(pem))
    } catch (err) {
      setInfo(null)
      setError(err instanceof Error ? err.message : 'The certificate could not be parsed.')
    }
  }

  const reset = () => {
    setPem('')
    setInfo(null)
    setError(null)
  }

  const status = useMemo(() => {
    if (!info) return null
    const now = Date.now()
    const total = info.notAfter.getTime() - info.notBefore.getTime()
    const elapsed = now - info.notBefore.getTime()
    const daysRemaining = Math.floor((info.notAfter.getTime() - now) / 86_400_000)
    const percent = total > 0 ? Math.min(100, Math.max(0, (elapsed / total) * 100)) : 0

    if (now < info.notBefore.getTime()) {
      return {
        label: 'Not yet valid',
        tone: 'coral' as const,
        daysRemaining,
        percent,
      }
    }
    if (now > info.notAfter.getTime()) {
      return {
        label: 'Expired',
        tone: 'coral' as const,
        daysRemaining,
        percent,
      }
    }
    if (daysRemaining <= 14) {
      return {
        label: 'Expiring soon',
        tone: 'yellow' as const,
        daysRemaining,
        percent,
      }
    }
    return {
      label: 'Currently valid',
      tone: 'mint' as const,
      daysRemaining,
      percent,
    }
  }, [info])

  return (
    <ToolShell
      inputTitle="Certificate"
      outputTitle="Validity"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaField
            label="PEM certificate"
            htmlFor="cex-pem"
            value={pem}
            onChange={setPem}
            rows={12}
            placeholder={'-----BEGIN CERTIFICATE-----\nMIIB…\n-----END CERTIFICATE-----'}
            hint="Paste the full PEM block, including the BEGIN and END lines."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void inspect()}>
              Check validity
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          {error && (
            <ErrorState
              title="Could not read the certificate"
              message={error}
              onRetry={() => void inspect()}
            />
          )}

          <Notice tone="blue">
            The certificate is decoded and parsed locally with a small ASN.1 reader. Nothing is
            uploaded, the certificate is not sent to a CA, and OpenKit does not check revocation or
            trust chains.
          </Notice>
        </>
      }
      output={
        <>
          {!info || !status ? (
            <p className="text-sm text-ink-400">
              Paste a certificate and press Check validity to read its dates.
            </p>
          ) : (
            <>
              <div
                className={`border-2 border-ink px-3 py-3 ${
                  status.tone === 'mint'
                    ? 'bg-accent-mint/30'
                    : status.tone === 'yellow'
                      ? 'bg-accent-yellow/40'
                      : 'bg-accent-coral/30'
                }`}
              >
                <div className="font-display text-xl font-bold">{status.label}</div>
                <p className="mt-1 font-mono text-[12px] text-ink-700">
                  {status.daysRemaining >= 0
                    ? `${status.daysRemaining} day${status.daysRemaining === 1 ? '' : 's'} remaining`
                    : `Expired ${Math.abs(status.daysRemaining)} day${
                        Math.abs(status.daysRemaining) === 1 ? '' : 's'
                      } ago`}
                </p>
                <div className="mt-2 h-3 w-full border-2 border-ink bg-card">
                  <div
                    className="h-full bg-accent-blue"
                    style={{ width: `${status.percent}%` }}
                    aria-hidden
                  />
                </div>
              </div>

              <StatRow>
                <StatBox label="Status" value={status.label} tone={status.tone} />
                <StatBox
                  label="Days left"
                  value={status.daysRemaining}
                  tone={status.daysRemaining < 0 ? 'coral' : 'mint'}
                />
                <StatBox label="Valid since" value={formatDate(info.notBefore)} tone="blue" />
                <StatBox label="Expires" value={formatDate(info.notAfter)} />
              </StatRow>

              <div className="flex flex-col gap-2 border-2 border-ink bg-card px-3 py-2">
                <h3 className="font-display text-xs font-bold uppercase tracking-widest text-ink-600">
                  Certificate details
                </h3>
                <dl className="flex flex-col gap-1 font-mono text-[12px]">
                  <div className="flex gap-2">
                    <dt className="w-28 shrink-0 text-ink-600">Subject</dt>
                    <dd className="min-w-0 flex-1 break-words">{info.subject ?? 'not found'}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-28 shrink-0 text-ink-600">Issuer</dt>
                    <dd className="min-w-0 flex-1 break-words">{info.issuer ?? 'not found'}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-28 shrink-0 text-ink-600">Serial</dt>
                    <dd className="min-w-0 flex-1 break-words">{info.serial ?? 'not found'}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-28 shrink-0 text-ink-600">Size</dt>
                    <dd>{info.byteLength} bytes</dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-col gap-1">
                <span className="label">SHA-256 fingerprint</span>
                <code className="output-area break-all text-[11px]">{info.fingerprintSha256}</code>
                <CopyButton value={info.fingerprintSha256} label="Copy fingerprint" size="sm" />
              </div>

              <Notice tone="yellow">
                This reads the dates written inside the certificate. It says nothing about whether
                the certificate is trusted, whether it has been revoked, or whether the host serving
                it is the right one — those checks need a trust store and a revocation service,
                which OpenKit does not have.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
