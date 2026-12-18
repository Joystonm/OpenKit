import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput, ToolTextArea } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { buildIframe, DEFAULT_IFRAME_OPTIONS, SANDBOX_TOKENS } from './lib/iframe'
import type { IframeOptions } from './lib/iframe'
import { cssToXPath, xpathToCss } from './lib/selectors'
import { DetailRow, Field, ProblemList, ProblemRow, SubHead, Toggle } from './shared'

/* -------------------------------------------------------------------------- */
/*  Entry point                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The Web Development embed tools.
 *
 * One file serves two catalogue entries; each one branches on `tool.id`.
 */
export default function WebEmbedTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'web-iframe-generator':
      return <IframeGeneratorTool />
    case 'web-css-selector-converter':
      return <SelectorConverterTool />
    default:
      return (
        <EmptyState
          title="Unknown tool"
          description={`No embed tool is registered under the id "${tool.id}".`}
        />
      )
  }
}

/* -------------------------------------------------------------------------- */
/*  1. Iframe Generator                                                       */
/* -------------------------------------------------------------------------- */

function IframeGeneratorTool() {
  const baseId = useId()
  const [options, setOptions] = useState<IframeOptions>(DEFAULT_IFRAME_OPTIONS)

  const result = useMemo(() => buildIframe(options), [options])

  const update = (patch: Partial<IframeOptions>) =>
    setOptions((current) => ({ ...current, ...patch }))

  const toggleSandbox = (token: string) => {
    const next = options.sandbox.includes(token)
      ? options.sandbox.filter((item) => item !== token)
      : [...options.sandbox, token]
    update({ sandbox: next })
  }

  return (
    <ToolShell
      inputTitle="Frame settings"
      outputTitle="Snippet"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <div className="flex flex-col gap-3">
          <Field label="Source URL" htmlFor={`${baseId}-src`} hint="The page the frame loads.">
            <input
              id={`${baseId}-src`}
              className="input font-mono text-[13px]"
              value={options.src}
              placeholder="https://example.com/embed"
              onChange={(e) => update({ src: e.target.value })}
            />
          </Field>

          <Field label="Title" htmlFor={`${baseId}-title`} hint="Describes the frame for screen readers.">
            <input
              id={`${baseId}-title`}
              className="input"
              value={options.title}
              placeholder="Embedded content"
              onChange={(e) => update({ title: e.target.value })}
            />
          </Field>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Field label="Width" htmlFor={`${baseId}-width`}>
              <input
                id={`${baseId}-width`}
                className="input font-mono text-[13px]"
                value={options.width}
                placeholder="640"
                onChange={(e) => update({ width: e.target.value })}
              />
            </Field>
            <Field label="Height" htmlFor={`${baseId}-height`}>
              <input
                id={`${baseId}-height`}
                className="input font-mono text-[13px]"
                value={options.height}
                placeholder="360"
                onChange={(e) => update({ height: e.target.value })}
              />
            </Field>
          </div>

          <Field
            label="allow attribute"
            htmlFor={`${baseId}-allow`}
            hint="Feature policy, e.g. fullscreen; clipboard-write"
          >
            <input
              id={`${baseId}-allow`}
              className="input font-mono text-[13px]"
              value={options.allow}
              placeholder="fullscreen; clipboard-write"
              onChange={(e) => update({ allow: e.target.value })}
            />
          </Field>

          <Field
            label="referrerpolicy"
            htmlFor={`${baseId}-referrer`}
            hint="How much of the referring URL is sent along."
          >
            <input
              id={`${baseId}-referrer`}
              className="input font-mono text-[13px]"
              value={options.referrerPolicy}
              onChange={(e) => update({ referrerPolicy: e.target.value })}
            />
          </Field>

          <div>
            <SubHead>sandbox tokens</SubHead>
            <p className="hint mt-1">
              Each token grants one capability. Leave them all off to lock the frame down completely.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SANDBOX_TOKENS.map((token) => (
                <button
                  key={token}
                  type="button"
                  aria-pressed={options.sandbox.includes(token)}
                  onClick={() => toggleSandbox(token)}
                  className={
                    options.sandbox.includes(token)
                      ? 'btn btn-sm btn-dark'
                      : 'btn btn-sm btn-default'
                  }
                >
                  {token}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Toggle
              id={`${baseId}-lazy`}
              label="Load lazily"
              checked={options.loading === 'lazy'}
              onChange={(checked) => update({ loading: checked ? 'lazy' : 'eager' })}
              hint={'loading="lazy" waits until the frame is near the viewport.'}
            />
            <Toggle
              id={`${baseId}-fullscreen`}
              label="Allow fullscreen"
              checked={options.allowFullscreen}
              onChange={(checked) => update({ allowFullscreen: checked })}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => setOptions(DEFAULT_IFRAME_OPTIONS)}>
              Reset
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          {result.errors.length > 0 && (
            <ErrorState title="This frame cannot be used as written" message={result.errors.join(' ')} />
          )}

          <StatRow>
            <StatBox label="Sandbox tokens" value={options.sandbox.length} />
            <StatBox label="Snippet length" value={result.snippet.length} tone="blue" hint="characters" />
            <StatBox
              label="Warnings"
              value={result.warnings.length}
              tone={result.warnings.length === 0 ? 'mint' : 'coral'}
            />
            <StatBox
              label="Scheme"
              value={options.src.trim().startsWith('https://') ? 'HTTPS' : 'Other'}
              tone={options.src.trim().startsWith('https://') ? 'mint' : 'yellow'}
            />
          </StatRow>

          {result.warnings.length > 0 && (
            <div>
              <SubHead>Worth checking</SubHead>
              <div className="mt-2">
                <ProblemList>
                  {result.warnings.map((warning, index) => (
                    <ProblemRow key={index} tone="warn">
                      {warning}
                    </ProblemRow>
                  ))}
                </ProblemList>
              </div>
            </div>
          )}

          <ToolOutput
            value={result.snippet}
            emptyMessage="The iframe snippet appears here."
            downloadName="iframe.html"
            mime="text/html;charset=utf-8"
          />

          <div>
            <SubHead>Attributes used</SubHead>
            <div className="mt-2">
              <DetailRow label="src" value={options.src.trim() || '(none)'} mono />
              <DetailRow label="sandbox" value={options.sandbox.join(' ') || '(none)'} mono />
              <DetailRow label="allow" value={options.allow.trim() || '(none)'} mono />
              <DetailRow label="title" value={options.title.trim() || '(none)'} />
            </div>
          </div>
        </div>
      }
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  2. CSS Selector Converter                                                  */
/* -------------------------------------------------------------------------- */

const SELECTOR_EXAMPLES = [
  'div.card > p.title',
  'ul#nav li a[href^="/docs"]',
  'tr:nth-child(2n+1) td',
  'section .item:not(.hidden)',
]

function SelectorConverterTool() {
  const baseId = useId()
  const [css, setCss] = useState('div.card > p.title')
  const [xpath, setXpath] = useState('//div[contains(concat(\' \', normalize-space(@class), \' \'), \' card \')]/p[contains(concat(\' \', normalize-space(@class), \' \'), \' title \')]')

  const toXPath = useMemo(() => cssToXPath(css), [css])
  const toCss = useMemo(() => xpathToCss(xpath), [xpath])

  return (
    <ToolShell
      inputTitle="Selectors"
      outputTitle="Conversion"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <div className="flex flex-col gap-3">
          <ToolTextArea
            id={`${baseId}-css`}
            label="CSS selector"
            value={css}
            onChange={setCss}
            rows={4}
            placeholder="div.card > p.title"
            hint="Type, class, id, attribute, the four combinators and the structural pseudo-classes are supported."
          />

          <div className="flex flex-wrap gap-2">
            {SELECTOR_EXAMPLES.map((example) => (
              <Button key={example} size="sm" variant="secondary" onClick={() => setCss(example)}>
                {example}
              </Button>
            ))}
          </div>

          <ToolTextArea
            id={`${baseId}-xpath`}
            label="XPath expression"
            value={xpath}
            onChange={setXpath}
            rows={4}
            placeholder="//div[@id='main']"
            hint="Absolute paths and the predicates this tool produces can be converted back."
          />

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setCss('')
                setXpath('')
              }}
            >
              Clear
            </Button>
          </div>
        </div>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <div>
            <SubHead>CSS to XPath</SubHead>
            {toXPath.ok ? (
              <div className="mt-2">
                <DetailRow label="Result" value={toXPath.value} mono />
              </div>
            ) : (
              <div className="mt-2">
                <ErrorState title="That selector cannot be converted" message={toXPath.error ?? ''} />
              </div>
            )}
          </div>

          <div>
            <SubHead>XPath to CSS</SubHead>
            {toCss.ok ? (
              <div className="mt-2">
                <DetailRow label="Result" value={toCss.value} mono />
              </div>
            ) : (
              <div className="mt-2">
                <ErrorState title="That expression cannot be converted" message={toCss.error ?? ''} />
              </div>
            )}
          </div>

          <ToolOutput
            value={
              [
                toXPath.ok ? `XPath: ${toXPath.value}` : '',
                toCss.ok ? `CSS:   ${toCss.value}` : '',
              ]
                .filter((line) => line !== '')
                .join('\n')
            }
            emptyMessage="Type a selector to see the conversion."
            downloadName="selector-conversion.txt"
          />

          <div>
            <SubHead>What is supported</SubHead>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-ink-600">
              <li>Type, universal, class, id and attribute selectors.</li>
              <li>The descendant, child, adjacent sibling and general sibling combinators.</li>
              <li>
                The attribute operators <code className="font-mono">=</code>,{' '}
                <code className="font-mono">^=</code>, <code className="font-mono">$=</code>,{' '}
                <code className="font-mono">*=</code>, <code className="font-mono">~=</code> and{' '}
                <code className="font-mono">|=</code>.
              </li>
              <li>
                <code className="font-mono">:first-child</code>,{' '}
                <code className="font-mono">:last-child</code>,{' '}
                <code className="font-mono">:only-child</code>,{' '}
                <code className="font-mono">:nth-child()</code> and{' '}
                <code className="font-mono">:not()</code>.
              </li>
            </ul>
          </div>
        </div>
      }
    />
  )
}
