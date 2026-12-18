import { useEffect, useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import { formatGrouped, formatNumber, parseNumber } from './format'
import type { ToolComponentProps } from '@/types/tool'

interface Currency {
  code: string
  name: string
  symbol: string
  /** Units of this currency per 1 USD. */
  rate: number
}

const STORAGE_KEY = 'openkit.currency-rates.v1'

/**
 * Indicative offline rates, quoted against 1 USD.
 *
 * OpenKit never contacts a network service, so these are a sensible starting
 * point that the user can edit. They are not market quotes.
 */
const DEFAULT_RATES: Currency[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', rate: 1 },
  { code: 'EUR', name: 'Euro', symbol: '€', rate: 0.92 },
  { code: 'GBP', name: 'British Pound', symbol: '£', rate: 0.79 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', rate: 155 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', rate: 0.88 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', rate: 1.37 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', rate: 1.52 },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', rate: 1.66 },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥', rate: 7.25 },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$', rate: 7.82 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', rate: 1.35 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', rate: 83.5 },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', rate: 1380 },
  { code: 'TWD', name: 'New Taiwan Dollar', symbol: 'NT$', rate: 32.8 },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', rate: 34.5 },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp', rate: 16200 },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', rate: 4.45 },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱', rate: 57.5 },
  { code: 'VND', name: 'Vietnamese Dong', symbol: '₫', rate: 25400 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', rate: 3.67 },
  { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼', rate: 3.75 },
  { code: 'QAR', name: 'Qatari Riyal', symbol: '﷼', rate: 3.64 },
  { code: 'ILS', name: 'Israeli Shekel', symbol: '₪', rate: 3.7 },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺', rate: 34.5 },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£', rate: 48.5 },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R', rate: 18.2 },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦', rate: 1620 },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh', rate: 129 },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'DH', rate: 9.85 },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', rate: 5.45 },
  { code: 'MXN', name: 'Mexican Peso', symbol: 'MX$', rate: 18.5 },
  { code: 'ARS', name: 'Argentine Peso', symbol: 'AR$', rate: 950 },
  { code: 'CLP', name: 'Chilean Peso', symbol: 'CLP$', rate: 950 },
  { code: 'COP', name: 'Colombian Peso', symbol: 'COL$', rate: 4100 },
  { code: 'PEN', name: 'Peruvian Sol', symbol: 'S/', rate: 3.75 },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr', rate: 10.6 },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr', rate: 11.1 },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr', rate: 6.87 },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł', rate: 3.95 },
  { code: 'CZK', name: 'Czech Koruna', symbol: 'Kč', rate: 23.4 },
  { code: 'HUF', name: 'Hungarian Forint', symbol: 'Ft', rate: 360 },
  { code: 'RON', name: 'Romanian Leu', symbol: 'lei', rate: 4.58 },
  { code: 'UAH', name: 'Ukrainian Hryvnia', symbol: '₴', rate: 41.5 },
  { code: 'RUB', name: 'Russian Ruble', symbol: '₽', rate: 92 },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨', rate: 278 },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', rate: 117 },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'Rs', rate: 295 },
  { code: 'NPR', name: 'Nepalese Rupee', symbol: '₨', rate: 133 },
]

function readStoredRates(): Currency[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_RATES
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return DEFAULT_RATES
    const byCode = new Map(parsed.map((c) => [c.code, c]))
    const merged = DEFAULT_RATES.map((currency) => {
      const stored = byCode.get(currency.code) as Currency | undefined
      if (stored && typeof stored.rate === 'number' && Number.isFinite(stored.rate) && stored.rate > 0) {
        return { ...currency, rate: stored.rate }
      }
      return currency
    })
    return merged
  } catch {
    return DEFAULT_RATES
  }
}

/**
 * Currency Converter — an offline, editable rate table.
 *
 * OpenKit does not fetch exchange rates, so the rates below are indicative
 * defaults that the user can change; edits are stored in the browser.
 */
export default function CurrencyConverterTool(_props: ToolComponentProps) {
  const [rates, setRates] = useState<Currency[]>(() => readStoredRates())
  const [amount, setAmount] = useState<string>('100')
  const [fromCode, setFromCode] = useState<string>('USD')
  const [toCode, setToCode] = useState<string>('EUR')

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rates))
    } catch {
      /* storage may be unavailable — the tool still works in memory */
    }
  }, [rates])

  const result = useMemo(() => {
    const amountValue = parseNumber(amount)
    if (amountValue === null) return { error: 'Enter a valid amount.', data: null }

    const from = rates.find((c) => c.code === fromCode)
    const to = rates.find((c) => c.code === toCode)
    if (!from || !to) return { error: 'Unknown currency selected.', data: null }
    if (from.rate <= 0 || to.rate <= 0) return { error: 'Rates must be greater than zero.', data: null }

    const inUsd = amountValue / from.rate
    const converted = inUsd * to.rate
    const crossRate = to.rate / from.rate

    return {
      error: null,
      data: {
        converted,
        inUsd,
        crossRate,
        from,
        to,
        amount: amountValue,
      },
    }
  }, [amount, fromCode, rates, toCode])

  const updateRate = (code: string, value: string) => {
    const parsed = parseNumber(value)
    setRates((current) =>
      current.map((c) =>
        c.code === code
          ? { ...c, rate: parsed !== null && parsed > 0 ? parsed : 0 }
          : c,
      ),
    )
  }

  const swap = () => {
    setFromCode(toCode)
    setToCode(fromCode)
  }

  return (
    <ToolShell
      inputTitle="Amount"
      outputTitle="Converted"
      settings={
        <div className="border-2 border-ink bg-accent-yellow px-3 py-2 text-sm">
          <strong>Indicative rates, editable.</strong> OpenKit works entirely
          offline and never fetches live exchange rates — the table below holds
          rounded reference rates you can edit to match your own source. Edits
          are saved in this browser only.
        </div>
      }
      input={
        <div className="flex flex-col gap-3">
          <div>
            <label className="label" htmlFor="cc-amount">
              Amount
            </label>
            <input
              id="cc-amount"
              className="input font-mono"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <div className="min-w-0">
              <label className="label" htmlFor="cc-from">
                From
              </label>
              <select
                id="cc-from"
                className="select"
                value={fromCode}
                onChange={(e) => setFromCode(e.target.value)}
              >
                {rates.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <Button
              variant="secondary"
              onClick={swap}
              aria-label="Swap the from and to currencies"
            >
              Swap
            </Button>
            <div className="min-w-0">
              <label className="label" htmlFor="cc-to">
                To
              </label>
              <select
                id="cc-to"
                className="select"
                value={toCode}
                onChange={(e) => setToCode(e.target.value)}
              >
                {rates.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Button
            variant="ghost"
            onClick={() => {
              setAmount('100')
              setFromCode('USD')
              setToCode('EUR')
              setRates(DEFAULT_RATES)
            }}
          >
            Reset amount and rates
          </Button>
        </div>
      }
      output={
        <div className="flex flex-col gap-3">
          {result.error || !result.data ? (
            <ErrorState
              title="Cannot convert"
              message={result.error ?? 'Something went wrong.'}
              onRetry={() => setAmount('100')}
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Converted amount"
                  tone="yellow"
                  value={`${result.data.to.symbol} ${formatGrouped(result.data.converted)}`}
                  hint={`${result.data.from.code} → ${result.data.to.code}`}
                />
                <StatBox
                  label="Exchange rate"
                  tone="mint"
                  value={`1 ${result.data.from.code} = ${formatNumber(
                    result.data.crossRate,
                  )} ${result.data.to.code}`}
                  hint="From the editable rate table"
                />
                <StatBox
                  label="Value in USD"
                  value={`$${formatGrouped(result.data.inUsd)}`}
                  hint="Base of the rate table"
                />
                <StatBox
                  label="Rate source"
                  value="Manual / offline"
                  hint="Not a live market quote"
                />
              </StatRow>

              <div>
                <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                  Editable rate table (per 1 USD)
                </h3>
                <div className="max-h-[360px] overflow-auto border-2 border-ink">
                  <table className="w-full border-collapse text-xs">
                    <thead className="sticky top-0">
                      <tr>
                        <th className="border-b-2 border-ink bg-paper px-2 py-1 text-left font-display uppercase">
                          Currency
                        </th>
                        <th className="border-b-2 border-ink bg-paper px-2 py-1 text-right font-display uppercase">
                          Rate
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rates.map((currency) => (
                        <tr key={currency.code}>
                          <td className="border-b border-ink-200 px-2 py-1">
                            <span className="font-bold">{currency.code}</span>{' '}
                            <span className="text-ink-600">{currency.name}</span>
                          </td>
                          <td className="border-b border-ink-200 px-2 py-1">
                            <label
                              className="sr-only"
                              htmlFor={`cc-rate-${currency.code}`}
                            >
                              Rate for {currency.code}
                            </label>
                            <input
                              id={`cc-rate-${currency.code}`}
                              className="input px-1 py-0.5 text-right font-mono"
                              inputMode="decimal"
                              value={currency.rate === 0 ? '' : String(currency.rate)}
                              onChange={(e) => updateRate(currency.code, e.target.value)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="hint mt-1">
                  A rate of 0 disables that currency until you type a valid number.
                </p>
              </div>
            </>
          )}
        </div>
      }
    />
  )
}
