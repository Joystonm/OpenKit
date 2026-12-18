import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import {
  decodeBase64,
  encodeBase64,
  escapeJsonString,
  toJsonStringLiteral,
  unescapeJsonString,
} from './lib'
import { CheckField, LiveRegion, SegmentedControl } from './shared'

type Direction = 'encode' | 'decode'

/**
 * A family of "text in, text out" encoders.
 *
 * JSON string escaping and Base64 share the same interaction — a direction
 * switch, one or two options and a single output panel — so they live in one
 * component and branch on `tool.id`.
 */
export default function EncodingTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [direction, setDirection] = useState<Direction>('encode')

  // JSON options
  const [wrapInQuotes, setWrapInQuotes] = useState(true)

  // Base64 options
  const [urlSafe, setUrlSafe] = useState(false)

  const { output, error, detail } = useMemo(() => {
    try {
      switch (tool.id) {
        case 'text-json-string-escape': {
          if (direction === 'encode') {
            const escaped = escapeJsonString(text)
            const output = wrapInQuotes ? toJsonStringLiteral(text) : escaped
            return {
              output,
              error: null,
              detail: `${escaped.length} escaped character${escaped.length === 1 ? '' : 's'}`,
            }
          }
          const unescaped = unescapeJsonString(text)
          return {
            output: unescaped,
            error: null,
            detail: 'Surrounding quotes are optional',
          }
        }

        case 'text-base64-encoder': {
          if (direction === 'encode') {
            const encoded = encodeBase64(text, urlSafe)
            return {
              output: encoded,
              error: null,
              detail: `${new TextEncoder().encode(text).length} byte${
                new TextEncoder().encode(text).length === 1 ? '' : 's'
              } in UTF-8`,
            }
          }
          const decoded = decodeBase64(text)
          return {
            output: decoded,
            error: null,
            detail: 'Decoded as UTF-8 text',
          }
        }

        default:
          return { output: '', error: null, detail: '' }
      }
    } catch (caught) {
      return {
        output: '',
        error: caught instanceof Error ? caught.message : 'Conversion failed.',
        detail: '',
      }
    }
  }, [tool.id, text, direction, wrapInQuotes, urlSafe])

  const inputLabel = direction === 'encode' ? 'Plain text' : 'Encoded text'
  const outputLabel = direction === 'encode' ? 'Encoded output' : 'Decoded output'
  const isDecoding = direction === 'decode'

  return (
    <ToolShell
      inputTitle={inputLabel}
      outputTitle={outputLabel}
      inputAccent="yellow"
      outputAccent="mint"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <SegmentedControl
            id="encoding-direction"
            label="Direction"
            value={direction}
            options={[
              { value: 'encode', label: 'Encode' },
              { value: 'decode', label: 'Decode' },
            ]}
            onChange={setDirection}
          />

          {tool.id === 'text-json-string-escape' && !isDecoding && (
            <CheckField
              id="wrap-quotes"
              label="Wrap in double quotes"
              checked={wrapInQuotes}
              onChange={setWrapInQuotes}
            />
          )}

          {tool.id === 'text-base64-encoder' && !isDecoding && (
            <CheckField
              id="url-safe"
              label="URL-safe alphabet"
              checked={urlSafe}
              onChange={setUrlSafe}
            />
          )}
        </div>
      }
      input={
        <>
          <ToolTextArea
            id="encoding-input"
            label={inputLabel}
            value={text}
            onChange={setText}
            rows={10}
            placeholder={
              direction === 'encode'
                ? 'Type or paste the text to encode…'
                : 'Paste the encoded text to decode…'
            }
          />
          <Button variant="primary" onClick={() => setText('')}>
            Clear
          </Button>
        </>
      }
      output={
        <LiveRegion>
          {error && <ErrorState message={error} />}
          <StatRow>
            <StatBox label="Input characters" value={text.length} tone="yellow" />
            <StatBox label="Output characters" value={output.length} tone="mint" />
          </StatRow>
          <ToolOutput
            value={output}
            downloadName={direction === 'encode' ? 'encoded.txt' : 'decoded.txt'}
            emptyMessage={
              direction === 'encode' ? 'Encoded output appears here.' : 'Decoded output appears here.'
            }
          />
          {detail && !error && <p className="hint">{detail}</p>}
        </LiveRegion>
      }
    />
  )
}
