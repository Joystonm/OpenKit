import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Panel } from '@/components/ui/Panel'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  curlToJavaScript,
  curlToPhp,
  curlToPython,
  decodeBase64,
  decodeUrl,
  encodeBase64,
  encodeUrl,
  parseCurl,
} from './lib/encoding'
import { ChipRow, ResetButton, ToolCheckbox, ToolError, ToolSelect } from './ui'

/**
 * Encoding tools: Base64, percent encoding and the cURL command converter.
 * Everything runs in the browser.
 */

const URL_MODES = [
  { value: 'component', label: 'Component (encodeURIComponent)' },
  { value: 'uri', label: 'Whole URI (encodeURI)' },
]

const CURL_LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python' },
  { value: 'php', label: 'PHP' },
]

export default function DeveloperEncodingTool({ tool }: ToolComponentProps) {
  const [source, setSource] = useState('')
  const [urlMode, setUrlMode] = useState('component')
  const [plusIsSpace, setPlusIsSpace] = useState(false)
  const [urlSafe, setUrlSafe] = useState(false)
  const [language, setLanguage] = useState('javascript')

  const encodedBase64 = useMemo(() => {
    try {
      return { value: encodeBase64(source, urlSafe), error: null as string | null }
    } catch (error) {
      return {
        value: '',
        error: error instanceof Error ? error.message : 'The text could not be encoded.',
      }
    }
  }, [source, urlSafe])

  const decodedBase64 = useMemo(() => {
    try {
      return { value: decodeBase64(source), error: null as string | null }
    } catch (error) {
      return {
        value: '',
        error: error instanceof Error ? error.message : 'The text could not be decoded.',
      }
    }
  }, [source])

  const encodedUrl = useMemo(() => {
    try {
      return {
        value: encodeUrl(source, urlMode === 'uri' ? 'uri' : 'component'),
        error: null as string | null,
      }
    } catch (error) {
      return {
        value: '',
        error: error instanceof Error ? error.message : 'The text could not be encoded.',
      }
    }
  }, [source, urlMode])

  const decodedUrl = useMemo(() => {
    try {
      return { value: decodeUrl(source, plusIsSpace), error: null as string | null }
    } catch (error) {
      return {
        value: '',
        error: error instanceof Error ? error.message : 'The text could not be decoded.',
      }
    }
  }, [source, plusIsSpace])

  const curl = useMemo(() => {
    if (source.trim() === '') return { value: null as ReturnType<typeof parseCurl> | null, error: null as string | null }
    try {
      return { value: parseCurl(source), error: null as string | null }
    } catch (error) {
      return {
        value: null,
        error: error instanceof Error ? error.message : 'The cURL command could not be parsed.',
      }
    }
  }, [source])

  const curlCode = useMemo(() => {
    if (!curl.value) return ''
    if (language === 'python') return curlToPython(curl.value)
    if (language === 'php') return curlToPhp(curl.value)
    return curlToJavaScript(curl.value)
  }, [curl.value, language])

  const reset = () => setSource('')

  switch (tool.id) {
    case 'base64-encoder':
      return (
        <ToolShell
          inputTitle="Text"
          outputTitle="Base64"
          input={
            <>
              <ToolTextArea
                label="Text to encode"
                id="base64-encoder-input"
                value={source}
                onChange={setSource}
                rows={10}
                placeholder="Hello, world!"
                hint="The text is encoded as UTF-8 first, so non-Latin characters survive the round trip."
              />
              <div className="flex flex-wrap items-center gap-3">
                <ToolCheckbox
                  label="URL-safe alphabet"
                  checked={urlSafe}
                  onChange={setUrlSafe}
                />
                <ResetButton onClick={reset} />
              </div>
            </>
          }
          output={
            <>
              {encodedBase64.error && <ToolError message={encodedBase64.error} />}
              {!encodedBase64.error && (
                <>
                  <StatRow>
                    <StatBox label="Input" value={`${source.length} chars`} tone="blue" />
                    <StatBox label="Output" value={`${encodedBase64.value.length} chars`} tone="mint" />
                  </StatRow>
                  <ToolOutput
                    value={encodedBase64.value}
                    downloadName="base64.txt"
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Paste text on the left to encode it."
                  />
                </>
              )}
            </>
          }
        />
      )

    case 'base64-decoder':
      return (
        <ToolShell
          inputTitle="Base64"
          outputTitle="Text"
          input={
            <>
              <ToolTextArea
                label="Base64 to decode"
                id="base64-decoder-input"
                value={source}
                onChange={setSource}
                rows={10}
                placeholder="SGVsbG8sIHdvcmxkIQ=="
                hint="Whitespace is ignored and both the standard and URL-safe alphabets are accepted."
              />
              <ResetButton onClick={reset} />
            </>
          }
          output={
            <>
              {decodedBase64.error && <ToolError title="Invalid Base64" message={decodedBase64.error} />}
              {!decodedBase64.error && (
                <ToolOutput
                  value={decodedBase64.value}
                  downloadName="decoded.txt"
                  mime="text/plain;charset=utf-8"
                  emptyMessage="Paste Base64 on the left to decode it."
                />
              )}
            </>
          }
        />
      )

    case 'url-encoder':
      return (
        <ToolShell
          inputTitle="Text"
          outputTitle="Encoded"
          input={
            <>
              <ToolTextArea
                label="Text or URL to encode"
                id="url-encoder-input"
                value={source}
                onChange={setSource}
                rows={10}
                placeholder="a value & another one"
                hint="Component encoding escapes every reserved character; whole-URI encoding keeps the URL structure."
              />
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[14rem] flex-1">
                  <ToolSelect
                    label="Mode"
                    id="url-encoder-mode"
                    value={urlMode}
                    onChange={setUrlMode}
                    options={URL_MODES}
                  />
                </div>
                <ResetButton onClick={reset} />
              </div>
            </>
          }
          output={
            <>
              {encodedUrl.error && <ToolError message={encodedUrl.error} />}
              {!encodedUrl.error && (
                <ToolOutput
                  value={encodedUrl.value}
                  downloadName="url-encoded.txt"
                  mime="text/plain;charset=utf-8"
                  emptyMessage="Paste text on the left to encode it."
                />
              )}
            </>
          }
        />
      )

    case 'url-decoder':
      return (
        <ToolShell
          inputTitle="Encoded"
          outputTitle="Decoded"
          input={
            <>
              <ToolTextArea
                label="Percent-encoded text"
                id="url-decoder-input"
                value={source}
                onChange={setSource}
                rows={10}
                placeholder="a%20value%20%26%20another%20one"
                hint="A stray % or an incomplete escape such as %2 is reported as an error."
              />
              <div className="flex flex-wrap items-center gap-3">
                <ToolCheckbox
                  label="Treat + as a space"
                  checked={plusIsSpace}
                  onChange={setPlusIsSpace}
                />
                <ResetButton onClick={reset} />
              </div>
            </>
          }
          output={
            <>
              {decodedUrl.error && <ToolError title="Invalid encoding" message={decodedUrl.error} />}
              {!decodedUrl.error && (
                <ToolOutput
                  value={decodedUrl.value}
                  downloadName="url-decoded.txt"
                  mime="text/plain;charset=utf-8"
                  emptyMessage="Paste encoded text on the left to decode it."
                />
              )}
            </>
          }
        />
      )

    case 'curl-to-code': {
      const parsed = curl.value
      return (
        <ToolShell
          inputTitle="cURL command"
          outputTitle="Code"
          input={
            <>
              <ToolTextArea
                label="cURL command"
                id="curl-to-code-input"
                value={source}
                onChange={setSource}
                rows={8}
                placeholder={'curl -X POST https://api.example.com/items -H "Content-Type: application/json" -d \'{"name":"Ada"}\''}
                hint="Paste a command copied from your browser's network tab or from the cURL manual."
              />
              <ResetButton onClick={reset} />
            </>
          }
          output={
            <>
              {curl.error && <ToolError title="Could not read the command" message={curl.error} />}
              {!curl.error && !parsed && (
                <EmptyState
                  title="Nothing to convert yet"
                  description="Paste a cURL command on the left to convert it to code."
                />
              )}
              {!curl.error && parsed && (
                <>
                  <StatRow>
                    <StatBox label="Method" value={parsed.method} tone="blue" />
                    <StatBox label="Headers" value={parsed.headers.length} tone="yellow" />
                    <StatBox label="Body" value={parsed.data ? 'Yes' : 'No'} tone="mint" />
                    <StatBox label="Auth" value={parsed.auth ? 'Basic' : 'None'} />
                  </StatRow>
                  <Panel title="Request">
                    <dl className="flex flex-col gap-2 text-sm">
                      <div className="min-w-0">
                        <dt className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                          URL
                        </dt>
                        <dd className="break-all font-mono text-[13px]">{parsed.url}</dd>
                      </div>
                      {parsed.headers.map((header, index) => (
                        <div key={`${header.name}-${index}`} className="min-w-0">
                          <dt className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                            {header.name}
                          </dt>
                          <dd className="break-all font-mono text-[13px]">{header.value}</dd>
                        </div>
                      ))}
                      {parsed.data && (
                        <div className="min-w-0">
                          <dt className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                            Body {parsed.dataIsForm ? '(form)' : ''}
                          </dt>
                          <dd className="break-all font-mono text-[13px]">{parsed.data}</dd>
                        </div>
                      )}
                      {parsed.auth && (
                        <div className="min-w-0">
                          <dt className="font-display text-[10px] font-bold uppercase tracking-widest text-ink-600">
                            Basic auth
                          </dt>
                          <dd className="break-all font-mono text-[13px]">
                            {parsed.auth.username}:{'*'.repeat(parsed.auth.password.length)}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </Panel>
                  <ChipRow
                    options={CURL_LANGUAGES}
                    value={language}
                    onChange={setLanguage}
                  />
                  <ToolOutput
                    value={curlCode}
                    downloadName={`request.${language === 'python' ? 'py' : language === 'php' ? 'php' : 'js'}`}
                    mime="text/plain;charset=utf-8"
                    emptyMessage="Paste a cURL command on the left to convert it."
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
