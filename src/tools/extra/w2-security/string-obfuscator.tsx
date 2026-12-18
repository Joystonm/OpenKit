import { useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { OBFUSCATION_PREFIX, deobfuscateString, obfuscateString } from './core'
import { LocalOnlyNotice, Notice, TextAreaField, TextField } from './ui'

/**
 * Reversible string obfuscation with a repeating XOR key.
 *
 * This is *not* encryption: the key sits next to the payload and the scheme is
 * trivially reversible. The UI says so everywhere.
 */
export default function StringObfuscatorTool({ tool }: ToolComponentProps) {
  void tool
  const [mode, setMode] = useState<'obfuscate' | 'deobfuscate'>('obfuscate')
  const [text, setText] = useState('')
  const [key, setKey] = useState('')
  const [result, setResult] = useState('')
  const [error, setError] = useState<string | null>(null)

  const run = () => {
    setError(null)
    try {
      if (mode === 'obfuscate') {
        setResult(obfuscateString(text, key))
      } else {
        setResult(deobfuscateString(text, key))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That could not be processed.')
      setResult('')
    }
  }

  const reset = () => {
    setMode('obfuscate')
    setText('')
    setKey('')
    setResult('')
    setError(null)
  }

  return (
    <ToolShell
      inputTitle="Text and key"
      outputTitle="Result"
      inputAccent="yellow"
      outputAccent="coral"
      input={
        <>
          <div>
            <span className="label">Mode</span>
            <div className="mt-1 flex flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <input
                  id="sec-obf-mode-obfuscate"
                  type="radio"
                  name="sec-obf-mode"
                  checked={mode === 'obfuscate'}
                  onChange={() => {
                    setMode('obfuscate')
                    setResult('')
                    setError(null)
                  }}
                  className="h-4 w-4 cursor-pointer accent-[#171717]"
                />
                <label
                  className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
                  htmlFor="sec-obf-mode-obfuscate"
                >
                  Obfuscate
                </label>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="sec-obf-mode-deobfuscate"
                  type="radio"
                  name="sec-obf-mode"
                  checked={mode === 'deobfuscate'}
                  onChange={() => {
                    setMode('deobfuscate')
                    setResult('')
                    setError(null)
                  }}
                  className="h-4 w-4 cursor-pointer accent-[#171717]"
                />
                <label
                  className="cursor-pointer font-display text-xs font-bold uppercase tracking-wide"
                  htmlFor="sec-obf-mode-deobfuscate"
                >
                  De-obfuscate
                </label>
              </div>
            </div>
          </div>

          <TextAreaField
            label={mode === 'obfuscate' ? 'Text to obfuscate' : 'Obfuscated payload'}
            htmlFor="sec-obf-text"
            value={text}
            onChange={(value) => {
              setText(value)
              setResult('')
              setError(null)
            }}
            rows={6}
            placeholder={mode === 'obfuscate' ? 'Plain text' : `${OBFUSCATION_PREFIX}...`}
          />

          <TextField
            label="Key"
            htmlFor="sec-obf-key"
            value={key}
            onChange={(value) => {
              setKey(value)
              setResult('')
              setError(null)
            }}
            placeholder="The XOR key"
            hint="The same key is needed to reverse the operation. Anyone with the key can undo it."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={run}>
              {mode === 'obfuscate' ? 'Obfuscate' : 'De-obfuscate'}
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <LocalOnlyNotice>
            The XOR and Base64 steps run in this tab. Nothing is uploaded and nothing is kept.
          </LocalOnlyNotice>

          <Notice tone="coral">
            <strong className="font-display font-bold">
              This is obfuscation, not encryption.
            </strong>{' '}
            The payload is XOR-ed with a repeating key and then Base64-encoded. Base64 is an encoding,
            not a cipher, and a repeating-key XOR is trivially reversible by anyone who has the key —
            which you have to keep, and which normally ends up next to the payload. Use this to keep
            casual readers out of a config value or a log line. Do not use it to protect a password,
            a key or anything else that genuinely matters: for that, use a real cipher such as
            AES-GCM through{' '}
            <code className="font-mono">crypto.subtle</code>.
          </Notice>
        </>
      }
      output={
        <>
          {error && <ErrorState title="Could not process that" message={error} />}

          {!result && !error && (
            <p className="text-sm text-ink-400">
              {mode === 'obfuscate' ? 'The obfuscated text appears here.' : 'The recovered text appears here.'}
            </p>
          )}

          {result && (
            <>
              <StatRow>
                <StatBox label="Mode" value={mode === 'obfuscate' ? 'Obfuscated' : 'Recovered'} tone="coral" />
                <StatBox label="Characters" value={result.length} tone="blue" />
                <StatBox
                  label="Format"
                  value={result.startsWith(OBFUSCATION_PREFIX) ? 'Base64' : 'Plain text'}
                  tone="yellow"
                />
              </StatRow>

              <div className="border-2 border-ink bg-card px-3 py-2">
                <div className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                  Result
                </div>
                <div className="mt-1 break-all whitespace-pre-wrap font-mono text-[13px]">
                  {result}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={result} label="Copy result" size="sm" />
                <DownloadButton value={result} filename="obfuscated.txt" label="Download .txt" size="sm" />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
