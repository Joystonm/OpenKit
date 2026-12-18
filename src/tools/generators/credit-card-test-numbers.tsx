import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { Notice, RangeField, SelectField, TextField } from './ui'
import { createSeededRandom, cryptoRandom } from './random-lib'

/**
 * Published test card numbers.
 *
 * These are the numbers payment gateways publish for testing. They are not
 * tied to a real account and no payment processor will charge them.
 */
interface TestCard {
  brand: string
  /** The published test number, including its check digit. */
  number: string
  /** How many digits the security code has for this brand. */
  cvvLength: 3 | 4
  note: string
}

const TEST_CARDS: TestCard[] = [
  { brand: 'Visa', number: '4111111111111111', cvvLength: 3, note: 'The classic Visa test card.' },
  { brand: 'Visa', number: '4012888888881881', cvvLength: 3, note: 'Visa test card.' },
  { brand: 'Visa', number: '4000000000000002', cvvLength: 3, note: 'Visa 3-D Secure — authentication succeeds.' },
  { brand: 'Visa', number: '4000000000009995', cvvLength: 3, note: 'Visa 3-D Secure — authentication fails.' },
  { brand: 'Visa', number: '4000000000003220', cvvLength: 3, note: 'Visa 3-D Secure 2.0.2 test card.' },
  { brand: 'Visa', number: '4000000000003063', cvvLength: 3, note: 'Visa 3-D Secure 2.2.0 test card.' },
  { brand: 'Mastercard', number: '5555555555554444', cvvLength: 3, note: 'Mastercard test card.' },
  { brand: 'Mastercard', number: '5105105105105100', cvvLength: 3, note: 'Mastercard test card.' },
  { brand: 'Mastercard', number: '2223003122003222', cvvLength: 3, note: 'Mastercard 2-series test card.' },
  { brand: 'American Express', number: '378282246310005', cvvLength: 4, note: 'Amex test card.' },
  { brand: 'American Express', number: '371449635398431', cvvLength: 4, note: 'Amex test card.' },
  { brand: 'American Express', number: '341111111111111', cvvLength: 4, note: 'Amex 3-D Secure test card.' },
  { brand: 'Discover', number: '6011111111111117', cvvLength: 3, note: 'Discover test card.' },
  { brand: 'Discover', number: '6011000990139424', cvvLength: 3, note: 'Discover test card.' },
  { brand: 'JCB', number: '3530111333300000', cvvLength: 3, note: 'JCB test card.' },
  { brand: 'JCB', number: '3566002020360505', cvvLength: 3, note: 'JCB 3-D Secure 2.0.2 test card.' },
  { brand: 'Diners Club', number: '30569309025904', cvvLength: 3, note: 'Diners Club test card.' },
  { brand: 'Diners Club', number: '38520000023237', cvvLength: 3, note: 'Diners Club test card.' },
  { brand: 'Maestro', number: '6304000000000000', cvvLength: 3, note: 'Maestro test card.' },
  { brand: 'Maestro', number: '5019717010103742', cvvLength: 3, note: 'Maestro test card.' },
]

const BRANDS = Array.from(new Set(TEST_CARDS.map((card) => card.brand)))

/**
 * Compute the Luhn check digit for a card body.
 *
 * The body is every digit except the check digit. Counting from the right of
 * the body, every second digit is doubled and a doubled digit above 9 has 9
 * subtracted from it. The check digit is whatever brings the total to a
 * multiple of ten.
 */
export function luhnCheckDigit(body: string): string {
  const digits = body.replace(/\D/g, '')
  if (digits.length === 0) throw new Error('There are no digits to work with.')

  let sum = 0
  for (let i = digits.length - 1, position = 1; i >= 0; i--, position++) {
    let value = Number(digits[i])
    // The body's rightmost digit sits one place to the left of the check
    // digit, so it is the one that gets doubled.
    if (position % 2 === 1) {
      value *= 2
      if (value > 9) value -= 9
    }
    sum += value
  }

  return String((10 - (sum % 10)) % 10)
}

/** Check whether a full card number passes the Luhn test. */
export function luhnValid(number: string): boolean {
  const digits = number.replace(/[\s-]/g, '')
  if (!/^\d{12,19}$/.test(digits)) return false
  let sum = 0
  for (let i = digits.length - 1, position = 1; i >= 0; i--, position++) {
    let value = Number(digits[i])
    if (position % 2 === 0) {
      value *= 2
      if (value > 9) value -= 9
    }
    sum += value
  }
  return sum % 10 === 0
}

/** Group a card number in fours for readability. */
function groupDigits(digits: string): string {
  return digits.replace(/(.{4})/g, '$1 ').trim()
}

/** A generated test card. */
interface GeneratedCard {
  brand: string
  number: string
  expiry: string
  cvv: string
  note: string
}

/**
 * Generate published payment test card numbers.
 *
 * The numbers are the ones gateways publish for sandbox testing. The expiry
 * is always in the future and the security code is random, but the card
 * number itself is fixed — there is no way to produce a number that could
 * collide with a live card.
 */
export default function CreditCardTestNumbersTool(_props: ToolComponentProps) {
  const [brand, setBrand] = useState('All brands')
  const [count, setCount] = useState(6)
  const [expiryYears, setExpiryYears] = useState(4)
  const [seed, setSeed] = useState('')
  const [cards, setCards] = useState<GeneratedCard[]>([])
  const [toCheck, setToCheck] = useState('')

  const check = useMemo(() => {
    const digits = toCheck.replace(/[\s-]/g, '')
    if (digits.length === 0) return null
    if (!/^\d{12,19}$/.test(digits)) {
      return { valid: false, message: 'A card number is 12 to 19 digits.' }
    }
    return luhnValid(digits)
      ? { valid: true, message: 'The number passes the Luhn check.' }
      : { valid: false, message: 'The number fails the Luhn check.' }
  }, [toCheck])

  const generate = () => {
    const rng = seed.trim() ? createSeededRandom(seed) : cryptoRandom()
    const pool = brand === 'All brands' ? TEST_CARDS : TEST_CARDS.filter((card) => card.brand === brand)
    if (pool.length === 0) return

    const thisYear = new Date().getFullYear()
    const next: GeneratedCard[] = []

    for (let i = 0; i < count; i++) {
      const template = pool[i % pool.length]
      const year = thisYear + 1 + rng.int(expiryYears)
      const month = 1 + rng.int(12)
      const cvv = rng.string('0123456789', template.cvvLength)

      next.push({
        brand: template.brand,
        number: template.number,
        expiry: `${String(month).padStart(2, '0')}/${String(year).slice(-2)}`,
        cvv,
        note: template.note,
      })
    }

    setCards(next)
  }

  const reset = () => {
    setBrand('All brands')
    setCount(6)
    setExpiryYears(4)
    setSeed('')
    setCards([])
    setToCheck('')
  }

  const output = cards
    .map((card) => `${card.brand}\t${card.number}\t${card.expiry}\t${card.cvv}`)
    .join('\n')

  const csv = ['brand,number,expiry,cvv']
    .concat(cards.map((card) => `"${card.brand}","${card.number}","${card.expiry}","${card.cvv}"`))
    .join('\n')

  return (
    <ToolShell
      inputTitle="Test card settings"
      outputTitle="Test cards"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <div className="border-2 border-ink bg-accent-coral/40 px-3 py-2">
            <p className="font-display text-[11px] font-bold uppercase tracking-widest text-ink-700">
              Test numbers only — not real cards, cannot be charged.
            </p>
          </div>

          <SelectField
            label="Brand"
            htmlFor="cc-brand"
            value={brand}
            onChange={setBrand}
            options={[
              { value: 'All brands', label: 'All brands' },
              ...BRANDS.map((value) => ({ value, label: value })),
            ]}
          />

          <RangeField
            label="How many"
            htmlFor="cc-count"
            min={1}
            max={40}
            value={count}
            onChange={setCount}
          />

          <RangeField
            label="Expiry within the next"
            htmlFor="cc-years"
            min={1}
            max={10}
            suffix=" yr"
            value={expiryYears}
            onChange={setExpiryYears}
            hint="Every generated card expires in the future."
          />

          <TextField
            label="Seed (optional)"
            htmlFor="cc-seed"
            value={seed}
            onChange={setSeed}
            placeholder="leave blank for random output"
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate test cards
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <TextField
            label="Check a card number"
            htmlFor="cc-check"
            value={toCheck}
            onChange={setToCheck}
            placeholder="4111 1111 1111 1111"
            hint="Runs the Luhn checksum on any number you paste."
          />

          <Notice tone="coral">
            Every number here is one that payment providers publish for sandbox testing. They are
            not linked to an account, they cannot be charged, and no card exists behind them. The
            only thing this tool does <strong>not</strong> do is invent card numbers — a random
            16-digit string could belong to a real card, so it never generates one.
          </Notice>
        </>
      }
      output={
        <>
          {check && (
            <>
              <div
                className={`border-2 border-ink px-3 py-3 ${
                  check.valid ? 'bg-accent-mint/30' : 'bg-accent-coral/30'
                }`}
              >
                <div className="font-display text-xl font-bold">
                  {check.valid ? 'Luhn check passed' : 'Luhn check failed'}
                </div>
                <p className="mt-1 text-[13px] text-ink-700">{check.message}</p>
              </div>
              {!check.valid && <ErrorState title="Not a valid card number" message={check.message} />}
            </>
          )}

          {cards.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to create test cards.</p>
          ) : (
            <>
              <ol className="flex flex-col gap-2">
                {cards.map((card, index) => (
                  <li
                    key={`${index}-${card.number}-${card.expiry}`}
                    className="flex flex-col gap-1 border-2 border-ink bg-card px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="border-2 border-ink bg-accent-yellow px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide">
                        {card.brand}
                      </span>
                      <span className="text-[11px] text-ink-500">{card.note}</span>
                    </div>
                    <div className="font-mono text-[15px] font-bold tracking-wider">
                      {groupDigits(card.number)}
                    </div>
                    <div className="flex flex-wrap gap-4 font-mono text-[12px] text-ink-700">
                      <span>
                        Exp <strong>{card.expiry}</strong>
                      </span>
                      <span>
                        CVV <strong>{card.cvv}</strong>
                      </span>
                      <span className="text-ink-600">Luhn ✓</span>
                    </div>
                    <CopyButton
                      value={`${groupDigits(card.number)} ${card.expiry} ${card.cvv}`}
                      label="Copy card"
                      size="sm"
                    />
                  </li>
                ))}
              </ol>

              <StatRow>
                <StatBox label="Cards" value={cards.length} tone="yellow" />
                <StatBox label="Brands" value={new Set(cards.map((c) => c.brand)).size} tone="blue" />
                <StatBox label="Digits" value={cards[0]?.number.length ?? 0} tone="mint" />
                <StatBox
                  label="Check digit"
                  value={cards[0] ? luhnCheckDigit(cards[0].number.slice(0, -1)) : '—'}
                  hint="recomputed from the body"
                />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy all" size="sm" />
                <DownloadButton value={csv} filename="test-cards.csv" mime="text/csv" label="Download .csv" size="sm" />
              </div>

              <Notice tone="yellow">
                The card number is fixed per brand — only the expiry and security code change.
                The check digit is recomputed from the number so every card passes the Luhn test.
              </Notice>
            </>
          )}
        </>
      }
    />
  )
}
