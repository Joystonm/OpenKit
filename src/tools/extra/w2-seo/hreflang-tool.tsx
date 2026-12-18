import { useId, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolTextArea } from '@/components/tools/TextToolFrame'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { buildHreflang, parseHreflangRows } from './lib/hreflang'
import { CodeBlock, EstimateNote, Field, FindingRow, SubHead } from './ui'

/**
 * hreflang builder.
 *
 * Builds the alternate link tags for the page head and the xhtml link
 * annotations for a sitemap, and checks that every locale version of a page
 * lists all the others.
 */

const SAMPLE = [
  'home | en-GB | https://example.com/en/',
  'home | en-US | https://example.com/en-us/',
  'home | de-DE | https://example.com/de/',
  'home | fr-FR | https://example.com/fr/',
  'home | x-default | https://example.com/',
  'pricing | en-GB | https://example.com/en/pricing',
  'pricing | de-DE | https://example.com/de/preise',
].join('\n')

export default function HreflangBuilderTool(_props: ToolComponentProps) {
  const id = useId()
  const [text, setText] = useState(SAMPLE)

  const entries = useMemo(() => parseHreflangRows(text), [text])
  const result = useMemo(() => buildHreflang(entries), [entries])

  const reset = () => setText(SAMPLE)

  const errors = result.issues.filter((issue) => issue.level === 'error')
  const warnings = result.issues.filter((issue) => issue.level === 'warn')

  const sitemap = result.sitemapXml
  const annotations = JSON.stringify(result.annotations, null, 2)

  return (
    <ToolShell
      inputTitle="Locale and URL pairs"
      outputTitle="Annotations"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <Field
            label="Locale and URL pairs"
            htmlFor={`${id}-rows`}
            hint="One per line. Use page | locale | url to group locales by page, or just locale | url for a single page."
          >
            <ToolTextArea
              id={`${id}-rows`}
              value={text}
              onChange={setText}
              rows={10}
              placeholder="home | en-GB | https://example.com/en/"
            />
          </Field>

          <Button onClick={reset} variant="secondary" size="sm">
            Reset to the example
          </Button>
        </>
      }
      output={
        <div className="flex flex-col gap-3" aria-live="polite">
          <StatRow>
            <StatBox label="Pages" value={result.pages.length} tone="yellow" />
            <StatBox label="Annotations" value={result.annotations.length} tone="blue" />
            <StatBox
              label="Errors"
              value={errors.length}
              tone={errors.length > 0 ? 'coral' : 'mint'}
            />
            <StatBox
              label="Warnings"
              value={warnings.length}
              tone={warnings.length > 0 ? 'yellow' : 'mint'}
            />
          </StatRow>

          {result.issues.length > 0 && (
            <div>
              <SubHead>Problems found</SubHead>
              <ul className="mt-1">
                {result.issues.map((issue, index) => (
                  <FindingRow
                    key={`${issue.code}-${index}`}
                    tone={issue.level === 'error' ? 'error' : issue.level === 'warn' ? 'warn' : 'info'}
                    title={issue.page ?? issue.code}
                  >
                    {issue.message}
                  </FindingRow>
                ))}
              </ul>
            </div>
          )}

          {result.pages.map((page) => (
            <div key={page.page}>
              <SubHead>Page: {page.page}</SubHead>
              <p className="mt-1 text-xs text-ink-600">
                Locales: {page.locales.join(', ')} —{' '}
                {page.reciprocal ? 'reciprocal' : 'not reciprocal'}
              </p>
              <div className="mt-2 flex flex-col gap-2">
                <CodeBlock>{page.linkTags.join('\n')}</CodeBlock>
                <div>
                  <CopyButton value={page.linkTags.join('\n')} label="Copy the link tags" size="sm" />
                </div>
              </div>
            </div>
          ))}

          <div>
            <SubHead>Sitemap annotations</SubHead>
            <div className="mt-2 flex flex-col gap-2">
              <CodeBlock>{sitemap}</CodeBlock>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={sitemap} label="Copy the sitemap XML" size="sm" />
                <DownloadButton
                  value={sitemap}
                  filename="hreflang-sitemap.xml"
                  label="Download the XML"
                  mime="application/xml;charset=utf-8"
                  size="sm"
                />
              </div>
            </div>
          </div>

          <div>
            <SubHead>Annotation set as JSON</SubHead>
            <div className="mt-2 flex flex-col gap-2">
              <CodeBlock>{annotations}</CodeBlock>
              <div>
                <CopyButton value={annotations} label="Copy the JSON" size="sm" />
              </div>
            </div>
          </div>

          <EstimateNote>
            Reciprocity is checked across the rows you paste in: every version of a page has to
            list every other version, and the set of locales has to match across the pages of a
            site. No URL is fetched, so the tool cannot tell you whether the pages exist.
          </EstimateNote>
        </div>
      }
    />
  )
}
