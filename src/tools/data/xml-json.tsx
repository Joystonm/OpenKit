import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { jsonToXml, parseXml, xmlNodeToValue } from './xml-utils'
import { ResetButton, TextFileDrop, Toggle, useTextFile } from './shared'

/**
 * XML → JSON.
 */
function XmlToJsonTool(_props: ToolComponentProps) {
  const { fileName, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [wrapRoot, setWrapRoot] = useState(false)
  const [indent, setIndent] = useState('2')

  const result = useMemo(() => {
    if (text.trim() === '') return { json: '', error: null as string | null }
    try {
      const root = parseXml(text)
      const value = xmlNodeToValue(root)
      const payload = wrapRoot ? { [root.name]: value } : value
      return {
        json: JSON.stringify(payload, null, Math.max(0, Math.min(8, Number(indent) || 2))),
        error: null,
      }
    } catch (caught) {
      return {
        json: '',
        error: caught instanceof Error ? caught.message : 'Could not parse that XML document.',
      }
    }
  }, [text, wrapRoot, indent])

  return (
    <ToolShell
      inputTitle="XML"
      outputTitle="JSON"
      inputAccent="blue"
      outputAccent="yellow"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".xml,.txt,application/xml,text/xml,text/plain"
            label="Drop an XML file here"
            hint="or click to browse — .xml"
          />
          <ToolTextArea
            id="xml-to-json-input"
            label="XML document"
            value={text}
            onChange={setText}
            rows={12}
            placeholder={'<users>\n  <user id="1">Ada</user>\n</users>'}
            hint="Attributes become @name keys, repeated elements become arrays."
          />
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[110px]">
              <label className="label" htmlFor="xml-to-json-indent">
                Indent
              </label>
              <input
                id="xml-to-json-indent"
                className="input"
                type="number"
                min={0}
                max={8}
                value={indent}
                onChange={(event) => setIndent(event.target.value)}
              />
            </div>
          </div>
          <div className="border-2 border-ink bg-card p-3">
            <Toggle
              id="xml-to-json-root"
              label="Keep the root element name"
              checked={wrapRoot}
              onChange={setWrapRoot}
              hint={'Wraps the result as { "root": … }.'}
            />
          </div>
          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          {error && <ErrorState title="Could not read that file" message={error} />}
        </>
      }
      output={
        result.error ? (
          <ErrorState title="Invalid XML" message={result.error} />
        ) : result.json ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={result.json} label="Copy JSON" size="sm" />
              <DownloadButton
                value={result.json}
                filename="data.json"
                mime="application/json;charset=utf-8"
                label="Download JSON"
                size="sm"
              />
            </div>
            <pre className="output-area max-h-[520px] overflow-auto whitespace-pre-wrap break-words">
              {result.json}
            </pre>
          </>
        ) : (
          <EmptyState
            title="Nothing to convert"
            description="Paste an XML document on the left and the JSON appears here."
          />
        )
      }
    />
  )
}

/**
 * JSON → XML.
 */
function JsonToXmlTool(_props: ToolComponentProps) {
  const { fileName, text, setText, error, loading, loadFile, reset } = useTextFile()
  const [rootName, setRootName] = useState('root')
  const [declaration, setDeclaration] = useState(true)

  const result = useMemo(() => {
    if (text.trim() === '') return { xml: '', error: null as string | null }
    let value: unknown
    try {
      value = JSON.parse(text) as unknown
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Unknown parser error.'
      return { xml: '', error: `That is not valid JSON — ${message}` }
    }
    try {
      const xml = jsonToXml(value, rootName.trim() || 'root')
      return {
        xml: declaration ? xml : xml.replace(/^<\?xml[^>]*\?>\n/, ''),
        error: null,
      }
    } catch (caught) {
      return {
        xml: '',
        error: caught instanceof Error ? caught.message : 'Could not build the XML document.',
      }
    }
  }, [text, rootName, declaration])

  return (
    <ToolShell
      inputTitle="JSON"
      outputTitle="XML"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <TextFileDrop
            onFile={(file) => void loadFile(file)}
            loading={loading}
            accept=".json,.txt,application/json,text/plain"
            label="Drop a JSON file here"
            hint="or click to browse — .json"
          />
          <ToolTextArea
            id="json-to-xml-input"
            label="JSON document"
            value={text}
            onChange={setText}
            rows={12}
            placeholder={'{\n  "id": 1,\n  "name": "Ada"\n}'}
            hint="Objects become elements, arrays become repeated <item> elements."
          />
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[160px]">
              <label className="label" htmlFor="json-to-xml-root">
                Root element
              </label>
              <input
                id="json-to-xml-root"
                className="input"
                value={rootName}
                onChange={(event) => setRootName(event.target.value)}
              />
            </div>
          </div>
          <div className="border-2 border-ink bg-card p-3">
            <Toggle
              id="json-to-xml-declaration"
              label="Include the XML declaration"
              checked={declaration}
              onChange={setDeclaration}
            />
          </div>
          <ResetButton onClick={reset} />
          {fileName && <p className="hint">{fileName}</p>}
          {error && <ErrorState title="Could not read that file" message={error} />}
        </>
      }
      output={
        result.error ? (
          <ErrorState title="Invalid JSON" message={result.error} />
        ) : result.xml ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={result.xml} label="Copy XML" size="sm" />
              <DownloadButton
                value={result.xml}
                filename="data.xml"
                mime="application/xml;charset=utf-8"
                label="Download XML"
                size="sm"
              />
            </div>
            <pre className="output-area max-h-[520px] overflow-auto whitespace-pre-wrap break-words">
              {result.xml}
            </pre>
          </>
        ) : (
          <EmptyState
            title="Nothing to convert"
            description="Paste a JSON document on the left and the XML appears here."
          />
        )
      }
    />
  )
}

/**
 * XML ⇄ JSON — two catalogue entries share this component.
 */
export default function XmlJsonTool({ tool }: ToolComponentProps) {
  if (tool.id === 'xml-to-json') return <XmlToJsonTool tool={tool} />
  return <JsonToXmlTool tool={tool} />
}
