import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatNumber, parseNumber, roundTo } from './format'
import type { ToolComponentProps } from '@/types/tool'

type System = 'metric' | 'imperial'

interface Band {
  max: number
  label: string
  tone: 'yellow' | 'blue' | 'coral' | 'mint'
}

/**
 * WHO body mass index bands.
 *
 * `max` is inclusive, so each band's lower edge is the previous band's upper
 * edge plus a tenth — except for the first band, which runs up to (but not
 * including) 16.
 */
const BANDS: Band[] = [
  { max: 15.9, label: 'Severe thinness', tone: 'coral' },
  { max: 16.9, label: 'Moderate thinness', tone: 'coral' },
  { max: 18.4, label: 'Mild thinness', tone: 'yellow' },
  { max: 24.9, label: 'Normal weight', tone: 'mint' },
  { max: 29.9, label: 'Overweight', tone: 'yellow' },
  { max: 34.9, label: 'Obese (class I)', tone: 'coral' },
  { max: 39.9, label: 'Obese (class II)', tone: 'coral' },
  { max: Infinity, label: 'Obese (class III)', tone: 'coral' },
]

const KG_PER_LB = 0.45359237
const CM_PER_INCH = 2.54

/** The readable BMI range for a band, e.g. `18.5 – 24.9` or `40+`. */
function bandRange(band: Band, index: number): string {
  if (band.max === Infinity) return '40+'
  if (index === 0) return `below ${(band.max + 0.1).toFixed(0)}`
  const previous = BANDS[index - 1]
  const low = (previous.max + 0.1).toFixed(1)
  return `${low} – ${band.max.toFixed(1)}`
}

/** BMI Calculator — metric or imperial, with the WHO bands and a healthy range. */
export default function BmiCalculatorTool(_props: ToolComponentProps) {
  const [system, setSystem] = useState<System>('metric')
  const [weight, setWeight] = useState<string>('70')
  const [heightCm, setHeightCm] = useState<string>('175')
  const [heightFt, setHeightFt] = useState<string>('5')
  const [heightIn, setHeightIn] = useState<string>('9')

  const result = useMemo(() => {
    const weightValue = parseNumber(weight)
    if (weightValue === null) return { error: 'Enter a valid weight.', data: null }
    if (weightValue <= 0) return { error: 'The weight must be greater than zero.', data: null }

    let heightMetres: number
    let heightLabel: string
    let weightKg: number

    if (system === 'metric') {
      const cm = parseNumber(heightCm)
      if (cm === null) return { error: 'Enter a valid height in centimetres.', data: null }
      if (cm <= 0) return { error: 'The height must be greater than zero.', data: null }
      heightMetres = cm / 100
      heightLabel = `${cm} cm`
      weightKg = weightValue
    } else {
      const ft = parseNumber(heightFt)
      const inches = parseNumber(heightIn)
      if (ft === null) return { error: 'Enter a valid height in feet.', data: null }
      if (inches === null) return { error: 'Enter a valid height in inches.', data: null }
      if (ft < 0 || inches < 0) return { error: 'The height cannot be negative.', data: null }
      const totalInches = ft * 12 + inches
      if (totalInches <= 0) return { error: 'The height must be greater than zero.', data: null }
      heightMetres = (totalInches * CM_PER_INCH) / 100
      heightLabel = `${ft} ft ${inches} in`
      weightKg = weightValue * KG_PER_LB
    }

    const bmi = weightKg / (heightMetres * heightMetres)
    const band = BANDS.find((b) => bmi <= b.max) ?? BANDS[BANDS.length - 1]
    const healthyLow = heightMetres * heightMetres * 18.5
    const healthyHigh = heightMetres * heightMetres * 24.9

    const toDisplay = (kg: number) =>
      system === 'metric' ? `${roundTo(kg, 1)} kg` : `${roundTo(kg / KG_PER_LB, 1)} lb`

    return {
      error: null,
      data: {
        bmi,
        band,
        heightLabel,
        healthyLow: toDisplay(healthyLow),
        healthyHigh: toDisplay(healthyHigh),
        weightKg,
        heightMetres,
      },
    }
  }, [heightCm, heightFt, heightIn, system, weight])

  return (
    <ToolShell
      inputTitle="Body"
      outputTitle="BMI"
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="bmi-system">
              Unit system
            </label>
            <select
              id="bmi-system"
              className="select"
              value={system}
              onChange={(e) => setSystem(e.target.value as System)}
            >
              <option value="metric">Metric (kg, cm)</option>
              <option value="imperial">Imperial (lb, ft/in)</option>
            </select>
          </div>

          <div>
            <label className="label" htmlFor="bmi-weight">
              Weight ({system === 'metric' ? 'kg' : 'lb'})
            </label>
            <input
              id="bmi-weight"
              className="input font-mono"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </div>

          {system === 'metric' ? (
            <div>
              <label className="label" htmlFor="bmi-height-cm">
                Height (cm)
              </label>
              <input
                id="bmi-height-cm"
                className="input font-mono"
                inputMode="decimal"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="bmi-height-ft">
                  Height (ft)
                </label>
                <input
                  id="bmi-height-ft"
                  className="input font-mono"
                  inputMode="numeric"
                  value={heightFt}
                  onChange={(e) => setHeightFt(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="bmi-height-in">
                  Height (in)
                </label>
                <input
                  id="bmi-height-in"
                  className="input font-mono"
                  inputMode="numeric"
                  value={heightIn}
                  onChange={(e) => setHeightIn(e.target.value)}
                />
              </div>
            </div>
          )}

          <Button
            variant="ghost"
            onClick={() => {
              setSystem('metric')
              setWeight('70')
              setHeightCm('175')
              setHeightFt('5')
              setHeightIn('9')
            }}
          >
            Reset
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {result.error || !result.data ? (
            <ErrorState
              title="Cannot calculate BMI"
              message={result.error ?? 'Something went wrong.'}
              onRetry={() => setWeight('70')}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Your BMI"
                  tone={result.data.band.tone}
                  value={formatNumber(roundTo(result.data.bmi, 1))}
                  hint={result.data.band.label}
                />
                <StatBox
                  label="Category"
                  value={result.data.band.label}
                  hint="WHO body mass index bands"
                />
                <StatBox
                  label="Healthy weight range"
                  tone="mint"
                  value={`${result.data.healthyLow} – ${result.data.healthyHigh}`}
                  hint="BMI 18.5 to 24.9 for your height"
                />
                <StatBox
                  label="Height"
                  value={result.data.heightLabel}
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  WHO BMI bands
                </h3>
                <ul className="flex flex-col gap-1">
                  {BANDS.map((band, index) => (
                    <li
                      key={band.label}
                      className={`flex items-center justify-between gap-3 border-2 px-2 py-1 text-sm ${
                        band.label === result.data.band.label
                          ? 'border-ink bg-accent-yellow'
                          : 'border-ink-200'
                      }`}
                    >
                      <span>{band.label}</span>
                      <span className="font-mono text-xs">{bandRange(band, index)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="hint">
                BMI is a population screening figure and not a diagnosis. Speak to
                a clinician about your individual situation.
              </p>
            </>
          )}
        </div>
      }
    />
  )
}
