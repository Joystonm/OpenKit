import { useMemo, useState } from 'react'
import { FileDrop } from '@/components/tools/FileDrop'
import { StatBox, StatRow, ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { downloadBlob, formatBytes } from '@/utils/download'
import { Notice, TextAreaField } from './ui'
import { redactFindings, scanText, type Finding } from './lib/secret-scan'

/**
 * Look for credentials in a piece of text.
 *
 * The text is read in the browser and never leaves the tab. Findings are
 * reported with the secret masked, so the report can be shared safely.
 */
export default function SecretScannerTool(_props: ToolComponentProps) {
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const findings = useMemo<Finding[]>(() => scanText(text), [text])

  const high = findings.filter((finding) => finding.severity === 'high').length

  const readFile = async (files: File[]) => {
    const file = files[0]
    if (!file) return
    setError(null)
    try {
      const contents = await file.text()
      setText(contents)
      setFileName(file.name)
    } catch {
      setError('That file could not be read as text.')
    }
  }

  const downloadRedacted = () => {
    const redacted = redactFindings(text, findings)
    downloadBlob(
      new Blob([redacted], { type: 'text/plain' }),
      `${fileName ? fileName.replace(/\.[^.]+$/, '') : 'scanned'}-redacted.txt`,
    )
  }

  return (
    <ToolShell
      inputTitle="Text to scan"
      outputTitle="Findings"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <FileDrop
            onFiles={(files) => void readFile(files)}
            accept=".txt,.env,.json,.yaml,.yml,.js,.ts,.py,.rb,.go,.sh,.ini,.conf,.properties"
            label="Drop a file to scan"
            hint="Or paste the text below. The file is read in the browser."
          />
          <TextAreaField
            label="Text"
            htmlFor="secret-scan-text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder={'const apiKey = "…"\nAWS_ACCESS_KEY_ID=AKIA…'}
          />
          {fileName && (
            <p className="font-mono text-[11px] text-ink-600">
              Scanning {fileName} · {formatBytes(new Blob([text]).size)}
            </p>
          )}
          {error && <ErrorState message={error} onRetry={() => setError(null)} />}
          <Notice tone="blue">
            The text is scanned in this tab and is never sent anywhere. The scan is a set of
            pattern rules, so it finds credentials that match those patterns — it cannot prove
            that a file is free of secrets.
          </Notice>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Findings" value={findings.length} tone="coral" />
            <StatBox label="High severity" value={high} tone="yellow" />
            <StatBox
              label="Lines scanned"
              value={text ? text.split('\n').length : 0}
              tone="mint"
            />
            <StatBox label="Text length" value={formatBytes(new Blob([text]).size)} />
          </StatRow>

          {findings.length > 0 ? (
            <>
              <div className="flex flex-col gap-2">
                {findings.map((finding, index) => (
                  <div
                    key={`${finding.id}-${finding.line}-${index}`}
                    className="border-2 border-ink bg-card p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold">{finding.label}</span>
                      <span
                        className={
                          finding.severity === 'high'
                            ? 'border-2 border-ink bg-accent-coral px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-widest'
                            : 'border-2 border-ink bg-accent-yellow px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-widest'
                        }
                      >
                        {finding.severity}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-ink-600">
                      Line {finding.line}, column {finding.column} · {finding.preview}
                    </p>
                  </div>
                ))}
              </div>
              <Button variant="primary" onClick={downloadRedacted}>
                Download a redacted copy
              </Button>
            </>
          ) : (
            <p className="text-sm text-ink-600">
              {text
                ? 'No credentials matched the patterns. That is not the same as the text being secret-free.'
                : 'Paste some text or drop a file to scan it.'}
            </p>
          )}
        </>
      }
    />
  )
}
