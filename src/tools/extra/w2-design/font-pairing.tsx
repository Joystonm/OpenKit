import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import {
  CURATED_PAIRINGS,
  FONT_USE_CASES,
  SYSTEM_FONTS,
  findFont,
  pairingsForUseCase,
  scorePairing,
  type FontUseCase,
} from './lib'
import { LiveRegion, SelectField, SpecList, TextField } from './shared'

const DEFAULT_SAMPLE =
  'Typography is the craft of endowing human language with a durable visual form.'

/**
 * Font pairing checker.
 *
 * Recommends pairings for a use case from a curated list and scores any two
 * families against each other. Every preview uses fonts that ship with the
 * operating system, so nothing is downloaded.
 */
export default function FontPairingChecker({ tool }: ToolComponentProps) {
  const [useCase, setUseCase] = useState<FontUseCase>('editorial')
  const [headingName, setHeadingName] = useState('Georgia')
  const [bodyName, setBodyName] = useState('Helvetica')
  const [sample, setSample] = useState(DEFAULT_SAMPLE)

  const heading = findFont(headingName) ?? SYSTEM_FONTS[0]
  const body = findFont(bodyName) ?? SYSTEM_FONTS[1]

  const score = useMemo(() => scorePairing(heading, body), [heading, body])

  const suggestions = useMemo(() => pairingsForUseCase(useCase), [useCase])

  const css = useMemo(
    () =>
      [
        `.${useCase}-heading {`,
        `  font-family: ${heading.stack};`,
        `  font-weight: 700;`,
        '}',
        `.${useCase}-body {`,
        `  font-family: ${body.stack};`,
        `  font-weight: 400;`,
        '}',
      ].join('\n'),
    [useCase, heading, body],
  )

  const fontOptions = SYSTEM_FONTS.map((font) => ({
    value: font.name,
    label: `${font.name} — ${font.category}`,
  }))

  return (
    <ToolShell
      inputTitle="Pairing"
      outputTitle={`${tool.name} output`}
      inputAccent="blue"
      outputAccent="yellow"
      settings={
        <div className="flex flex-wrap items-end gap-4">
          <SelectField
            id="pairing-usecase"
            label="Use case"
            value={useCase}
            options={FONT_USE_CASES.map((entry) => ({
              value: entry,
              label: entry.replace('-', ' '),
            }))}
            onChange={(value) => setUseCase(value as FontUseCase)}
          />
          <SelectField
            id="pairing-heading"
            label="Heading font"
            value={headingName}
            options={fontOptions}
            onChange={setHeadingName}
          />
          <SelectField
            id="pairing-body"
            label="Body font"
            value={bodyName}
            options={fontOptions}
            onChange={setBodyName}
          />
          <Button
            variant="secondary"
            onClick={() => {
              setUseCase('editorial')
              setHeadingName('Georgia')
              setBodyName('Helvetica')
              setSample(DEFAULT_SAMPLE)
            }}
          >
            Reset
          </Button>
        </div>
      }
      input={
        <div className="flex min-w-0 flex-col gap-4">
          <TextField
            id="pairing-sample"
            label="Sample text"
            value={sample}
            onChange={setSample}
            widthClass="w-full"
          />
          <div className="border-2 border-ink bg-card p-4">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Preview
            </span>
            <p
              className="mt-2 text-ink"
              style={{ fontFamily: heading.stack, fontWeight: 700, fontSize: '1.75rem' }}
            >
              {heading.name}
            </p>
            <p className="mt-3 text-ink" style={{ fontFamily: body.stack, fontSize: '1rem' }}>
              {sample}
            </p>
            <p className="mt-3 text-[13px] text-ink-400">
              Previews use the system fonts in each family&apos;s stack — no web
              fonts are downloaded.
            </p>
          </div>
        </div>
      }
      output={
        <LiveRegion>
          <StatRow>
            <StatBox
              label="Score"
              value={`${score.score}/100`}
              tone={score.recommended ? 'mint' : 'coral'}
              hint={score.recommended ? 'Recommended' : 'Use with care'}
            />
            <StatBox label="Heading" value={heading.name} tone="blue" />
            <StatBox label="Body" value={body.name} tone="yellow" />
          </StatRow>

          <ul className="flex flex-col gap-1 text-sm">
            {score.reasons.map((reason) => (
              <li key={reason} className="border-2 border-ink bg-card px-2 py-1 text-ink-600">
                {reason}
              </li>
            ))}
          </ul>

          <SpecList
            items={[
              { label: 'Heading family', value: heading.category },
              { label: 'Body family', value: body.category },
              { label: 'Heading x-height', value: `${Math.round(heading.xHeight * 1000) / 1000}em` },
              { label: 'Body x-height', value: `${Math.round(body.xHeight * 1000) / 1000}em` },
              { label: 'x-height difference', value: `${Math.round(Math.abs(heading.xHeight - body.xHeight) * 1000) / 10}%` },
              { label: 'Ships with', value: heading.ships.join(', ') },
            ]}
          />

          <div className="flex flex-col gap-2">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
              Curated pairings for {useCase.replace('-', ' ')}
            </span>
            {suggestions.length === 0 ? (
              <p className="hint">
                No curated pairing for this use case yet — check a different one,
                or score your own pair above.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {suggestions.map((pairing) => (
                  <li key={pairing.id} className="border-2 border-ink bg-card p-3">
                    <p className="font-display text-sm font-bold text-ink">
                      {pairing.heading} + {pairing.body}
                    </p>
                    <p className="mt-1 text-xs text-ink-600">{pairing.rationale}</p>
                    <p
                      className="mt-2 text-sm text-ink"
                      style={{ fontFamily: findFont(pairing.heading)?.stack ?? 'serif' }}
                    >
                      {pairing.heading} sample
                    </p>
                    <p
                      className="mt-1 text-sm text-ink"
                      style={{ fontFamily: findFont(pairing.body)?.stack ?? 'sans-serif' }}
                    >
                      {sample}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <ToolOutput
            value={css}
            downloadName="font-pairing.css"
            mime="text/css"
            emptyMessage="The CSS appears here."
          />
          <p className="hint">
            The score weighs complementary categories, how close the two
            x-heights are and whether the families share a weight. The curated
            list holds {CURATED_PAIRINGS.length} pairings across{' '}
            {FONT_USE_CASES.length} use cases.
          </p>
        </LiveRegion>
      }
    />
  )
}
