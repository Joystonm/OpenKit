import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { formatBytes } from '@/utils/download'
import { splitWords } from '@/utils/text'
import { OptionSelect, ResetButton, TextFileDrop, useTextFile } from './shared'

const MIME_BY_EXTENSION: Record<string, string> = {
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  json: 'application/json',
  xml: 'application/xml',
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  ts: 'text/plain',
  py: 'text/x-python',
  yml: 'application/yaml',
  yaml: 'application/yaml',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  zip: 'application/zip',
}

/**
 * Document Metadata Viewer — shows file details and a preview of the contents.
 */
export default function DocumentMetadataViewerTool(_props: ToolComponentProps) {
  const { fileName, fileSize, lastModified, text, error, loading, loadFile, reset } = useTextFile()
  const [previewLines, setPreviewLines] = useState('20')
  const [previewChars, setPreviewChars] = useState('2000')

  const extension = useMemo(() => {
    const match = fileName.match(/\.([^.]+)$/)
    return match ? match[1].toLowerCase() : ''
  }, [fileName])

  const mimeType = useMemo(() => {
    if (!fileName) return 'unknown'
    return MIME_BY_EXTENSION[extension] ?? 'unknown'
  }, [fileName, extension])

  const lineCount = useMemo(
    () => (text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length),
    [text],
  )

  const wordCount = useMemo(() => splitWords(text).length, [text])

  const binary = useMemo(() => {
    if (text.length === 0) return false
    const sample = text.slice(0, 2000)
    const odd = sample.split('').filter((ch) => ch === '�').length
    return odd / Math.max(1, sample.length) > 0.02
  }, [text])

  const preview = useMemo(() => {
    const charLimit = Math.max(1, Number(previewChars) || 2000)
    const lineLimit = Math.max(1, Number(previewLines) || 20)
    const lines = text.split(/\r\n|\r|\n/).slice(0, lineLimit)
    const joined = lines.join('\n')
    return {
      text: joined.length > charLimit ? `${joined.slice(0, charLimit)}\n…` : joined,
      truncated: text.length > joined.length || joined.length > charLimit,
    }
  }, [text, previewLines, previewChars])

  const hasFile = fileName !== ''

  return (
    <ToolShell
      inputTitle="File"
      outputTitle="Metadata"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".txt,.md,.markdown,.csv,.tsv,.json,.xml,.html,.htm,.css,.js,.ts,.py,.yml,.yaml,.docx,.xlsx,.pdf,.png,.jpg,.jpeg,.gif,.svg,.webp,.zip,text/plain"
            label="Drop a file here"
            hint="or click to browse — any file type"
          />
          <div className="flex flex-wrap items-end gap-3">
            <OptionSelect
              id="metadata-lines"
              label="Preview lines"
              value={previewLines}
              onChange={setPreviewLines}
              options={['10', '20', '50', '100', '200'].map((value) => ({ value, label: value }))}
            />
            <OptionSelect
              id="metadata-chars"
              label="Preview characters"
              value={previewChars}
              onChange={setPreviewChars}
              options={['500', '2000', '5000', '20000'].map((value) => ({ value, label: value }))}
            />
            <ResetButton onClick={reset} />
          </div>
          {error && <p className="hint text-coral">{error}</p>}
        </>
      }
      output={
        hasFile ? (
          <>
            <StatRow>
              <StatBox label="File name" value={<span className="break-all">{fileName}</span>} tone="yellow" />
              <StatBox label="Size" value={formatBytes(fileSize)} tone="blue" hint={`${fileSize} bytes`} />
              <StatBox label="Type" value={mimeType} tone="mint" hint={extension ? `.${extension}` : 'no extension'} />
              <StatBox
                label="Last modified"
                value={lastModified ? lastModified.toLocaleDateString() : 'unknown'}
                tone="coral"
                hint={lastModified ? lastModified.toLocaleTimeString() : undefined}
              />
            </StatRow>

            <StatRow>
              <StatBox label="Lines" value={lineCount.toLocaleString()} tone="neutral" />
              <StatBox label="Words" value={wordCount.toLocaleString()} tone="neutral" />
              <StatBox
                label="Characters"
                value={text.length.toLocaleString()}
                tone="neutral"
              />
              <StatBox
                label="Newlines"
                value={(text.match(/\r\n|\r|\n/g) ?? []).length.toLocaleString()}
                tone="neutral"
                hint="line endings"
              />
            </StatRow>

            {binary ? (
              <p className="hint">
                This looks like a binary file — the preview below may not be readable text.
              </p>
            ) : null}

            <section className="min-w-0">
              <h3 className="mb-1 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                Preview
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <CopyButton value={preview.text} label="Copy preview" size="sm" />
              </div>
              <pre className="output-area mt-2 max-h-[420px] overflow-auto whitespace-pre-wrap break-words">
                {preview.text || '(the file is empty)'}
              </pre>
              {preview.truncated && <p className="hint">The preview is truncated.</p>}
            </section>
          </>
        ) : (
          <EmptyState
            title="No file loaded"
            description="Drop a file on the left to inspect its metadata and preview its contents."
          />
        )
      }
    />
  )
}
