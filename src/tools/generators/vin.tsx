import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, NumberedList, RangeField, SelectField, TextField } from './ui'
import { createSeededRandom, cryptoRandom } from './random-lib'

/** Characters a VIN may contain. The letters I, O and Q are excluded. */
const VIN_ALPHABET = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'

/**
 * The transliteration table from 49 CFR 565.15.
 *
 * Every letter is replaced by a number, the digits keep their own value, and
 * the letters I, O and Q never appear in a VIN at all.
 */
const VIN_VALUES: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7,
  R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
}

/** The position weights from 49 CFR 565.15. Position 9 has weight zero. */
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2]

/**
 * World Manufacturer Identifiers.
 *
 * `ZZZ` cannot belong to a real manufacturer, because the first character of
 * a WMI is a region code and Z is not one, so it is the default here. The
 * others are real manufacturer identifiers — useful when you need the shape of
 * a real VIN, but they do not identify a vehicle that exists.
 */
const WMIS: { value: string; label: string; note: string }[] = [
  { value: 'ZZZ', label: 'ZZZ — placeholder for sample data', note: 'Not tied to a manufacturer' },
  { value: '1FT', label: '1FT — Ford (North America)', note: 'Real manufacturer identifier' },
  { value: '1G1', label: '1G1 — Chevrolet (North America)', note: 'Real manufacturer identifier' },
  { value: 'JH4', label: 'JH4 — Honda (North America)', note: 'Real manufacturer identifier' },
  { value: 'JTD', label: 'JTD — Toyota (Japan)', note: 'Real manufacturer identifier' },
  { value: 'KMH', label: 'KMH — Hyundai (Korea)', note: 'Real manufacturer identifier' },
  { value: 'WBA', label: 'WBA — BMW (Germany)', note: 'Real manufacturer identifier' },
  { value: 'WDD', label: 'WDD — Mercedes-Benz (Germany)', note: 'Real manufacturer identifier' },
  { value: 'WAU', label: 'WAU — Audi (Germany)', note: 'Real manufacturer identifier' },
  { value: '5YJ', label: '5YJ — Tesla (North America)', note: 'Real manufacturer identifier' },
]

/** Model year codes, cycling every 30 years. */
const YEAR_CODES: Record<number, string> = {
  2010: 'A', 2011: 'B', 2012: 'C', 2013: 'D', 2014: 'E', 2015: 'F', 2016: 'G',
  2017: 'H', 2018: 'J', 2019: 'K', 2020: 'L', 2021: 'M', 2022: 'N', 2023: 'P',
  2024: 'R', 2025: 'S', 2026: 'T', 2027: 'V', 2028: 'W', 2029: 'X', 2030: 'Y',
  2031: '1', 2032: '2', 2033: '3', 2034: '4', 2035: '5', 2036: '6', 2037: '7',
  2038: '8', 2039: '9',
}

const CURRENT_YEAR = 2026

/** The result of checking a VIN. */
interface VinResult {
  valid: boolean
  expected: string
  given: string
  message: string
}

/**
 * Compute the check digit that belongs at position 9 of a VIN.
 *
 * The rule comes from 49 CFR 565.15: transliterate every character to a
 * number, multiply by the position weight, add them up and take the result
 * modulo 11. A remainder of ten is written as X. Position 9 has a weight of
 * zero, so the check digit does not depend on itself.
 */
export function vinCheckDigit(vin: string): string {
  const clean = vin.toUpperCase()
  if (clean.length !== 17) {
    throw new Error('A VIN is exactly 17 characters long.')
  }

  let sum = 0
  for (let i = 0; i < 17; i++) {
    if (i === 8) continue // position 9 carries no weight
    const char = clean[i]
    let value: number
    if (char >= '0' && char <= '9') {
      value = Number(char)
    } else {
      const mapped = VIN_VALUES[char]
      if (mapped === undefined) {
        throw new Error(`"${char}" is not allowed in a VIN.`)
      }
      value = mapped
    }
    sum += value * VIN_WEIGHTS[i]
  }

  const remainder = sum % 11
  return remainder === 10 ? 'X' : String(remainder)
}

/** Check a VIN's format and check digit. */
export function validateVin(input: string): VinResult {
  const clean = input.trim().toUpperCase().replace(/\s+/g, '')

  if (clean.length === 0) {
    return { valid: false, expected: '', given: '', message: 'Enter a VIN to check it.' }
  }
  if (clean.length !== 17) {
    return {
      valid: false,
      expected: '',
      given: '',
      message: `A VIN is 17 characters long; this one has ${clean.length}.`,
    }
  }

  const illegal = [...clean].find((char) => !VIN_ALPHABET.includes(char))
  if (illegal) {
    return {
      valid: false,
      expected: '',
      given: '',
      message: `"${illegal}" cannot appear in a VIN — the letters I, O and Q are excluded.`,
    }
  }

  const given = clean[8]
  const expected = vinCheckDigit(clean)
  const valid = given === expected

  return {
    valid,
    expected,
    given,
    message: valid
      ? 'The format and the check digit are both correct.'
      : `The check digit at position 9 should be ${expected}, not ${given}.`,
  }
}

/**
 * Generate vehicle identification numbers.
 *
 * Each VIN is 17 characters, contains no I, O or Q, and carries a check digit
 * at position 9 that is computed with the 49 CFR 565 algorithm, so every VIN
 * produced here validates.
 */
export default function VinGeneratorTool(_props: ToolComponentProps) {
  const [wmi, setWmi] = useState('ZZZ')
  const [year, setYear] = useState(CURRENT_YEAR)
  const [count, setCount] = useState(5)
  const [seed, setSeed] = useState('')
  const [vins, setVins] = useState<string[]>([])
  const [toCheck, setToCheck] = useState('')

  const check = useMemo(() => validateVin(toCheck), [toCheck])

  const yearOptions = useMemo(
    () =>
      Object.keys(YEAR_CODES)
        .map(Number)
        .sort((a, b) => a - b)
        .map((value) => ({ value: String(value), label: String(value) })),
    [],
  )

  const generate = () => {
    const rng = seed.trim() ? createSeededRandom(seed) : cryptoRandom()
    const next: string[] = []

    for (let i = 0; i < count; i++) {
      // Positions 4-8 are the vehicle attributes, position 10 the model year,
      // position 11 the plant, positions 12-17 the serial number.
      const attributes = rng.string(VIN_ALPHABET, 5)
      const modelYear = YEAR_CODES[year]
      const plant = rng.string('ABCDEFGHJKLMNPRSTUVWXYZ', 1)
      const serial = rng.string('0123456789', 6)

      // Build the VIN with a placeholder at position 9, then compute the real
      // check digit and drop it in.
      const withPlaceholder = `${wmi}${attributes}0${modelYear}${plant}${serial}`
      const checkDigit = vinCheckDigit(withPlaceholder)
      next.push(`${wmi}${attributes}${checkDigit}${modelYear}${plant}${serial}`)
    }

    setVins(next)
  }

  const reset = () => {
    setWmi('ZZZ')
    setYear(CURRENT_YEAR)
    setCount(5)
    setSeed('')
    setVins([])
    setToCheck('')
  }

  const output = vins.join('\n')
  const wmiNote = WMIS.find((item) => item.value === wmi)?.note ?? ''

  return (
    <ToolShell
      inputTitle="VIN settings"
      outputTitle="Vehicle identification numbers"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <SelectField
            label="Manufacturer identifier"
            htmlFor="vin-wmi"
            value={wmi}
            onChange={setWmi}
            options={WMIS.map((item) => ({ value: item.value, label: item.label }))}
            hint={wmiNote}
          />

          <SelectField
            label="Model year"
            htmlFor="vin-year"
            value={String(year)}
            onChange={(value) => setYear(Number(value))}
            options={yearOptions}
            hint={`Year code ${YEAR_CODES[year]} at position 10.`}
          />

          <RangeField
            label="How many"
            htmlFor="vin-count"
            min={1}
            max={50}
            value={count}
            onChange={setCount}
          />

          <TextField
            label="Seed (optional)"
            htmlFor="vin-seed"
            value={seed}
            onChange={setSeed}
            placeholder="leave blank for random output"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate VINs
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <TextField
            label="Check an existing VIN"
            htmlFor="vin-check"
            value={toCheck}
            onChange={setToCheck}
            placeholder="1FTFW1ET4DFC10312"
            hint="Paste a VIN to verify its format and check digit."
          />

          <Notice tone="blue">
            Each VIN is 17 characters, contains no <strong>I, O or Q</strong>, and the character at
            position 9 is the check digit computed with the 49 CFR 565 algorithm — so every VIN
            shown here validates against a real checker.
          </Notice>
        </>
      }
      output={
        <>
          {toCheck.trim() !== '' && (
            <>
              <div
                className={`border-2 border-ink px-3 py-3 ${
                  check.valid ? 'bg-accent-mint/30' : 'bg-accent-coral/30'
                }`}
              >
                <div className="font-display text-xl font-bold">
                  {check.valid ? 'Valid VIN' : 'Not a valid VIN'}
                </div>
                <p className="mt-1 text-[13px] text-ink-700">{check.message}</p>
              </div>

              {!check.valid && (
                <ErrorState title="VIN check failed" message={check.message} />
              )}
            </>
          )}

          {vins.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create VINs.</p>
          ) : (
            <>
              <NumberedList items={vins} emptyMessage="No VINs yet." />

              <StatRow>
                <StatBox label="VINs" value={vins.length} tone="yellow" />
                <StatBox label="Length" value="17" tone="blue" />
                <StatBox label="Year code" value={YEAR_CODES[year]} tone="mint" />
                <StatBox label="Manufacturer" value={wmi} />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={output} filename="vins.txt" label="Download .txt" size="sm" />
              </div>

              {wmi !== 'ZZZ' && (
                <Notice tone="coral">
                  The <strong>{wmi}</strong> identifier belongs to a real manufacturer, so these
                  numbers use a real company code. They do not identify any vehicle that exists,
                  and no registry, insurer or dealership will recognise them.
                </Notice>
              )}
            </>
          )}
        </>
      }
    />
  )
}
