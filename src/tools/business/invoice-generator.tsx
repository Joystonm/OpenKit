import { useMemo, useRef, useState } from 'react'
import { Download, Plus, Printer, Trash2 } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import { Panel } from '@/components/ui/Panel'
import type { ToolComponentProps } from '@/types/tool'
import { downloadJson, downloadText, safeFilename } from '@/utils/download'
import { clamp, round2, toNumber } from './shared'

interface LineItem {
  id: string
  description: string
  quantity: string
  rate: string
}

type DiscountMode = 'percent' | 'fixed'

const CURRENCIES = [
  { code: 'USD', label: 'US Dollar (USD)' },
  { code: 'EUR', label: 'Euro (EUR)' },
  { code: 'GBP', label: 'British Pound (GBP)' },
  { code: 'AUD', label: 'Australian Dollar (AUD)' },
  { code: 'CAD', label: 'Canadian Dollar (CAD)' },
  { code: 'CHF', label: 'Swiss Franc (CHF)' },
  { code: 'SEK', label: 'Swedish Krona (SEK)' },
  { code: 'NOK', label: 'Norwegian Krone (NOK)' },
  { code: 'DKK', label: 'Danish Krone (DKK)' },
  { code: 'PLN', label: 'Polish Złoty (PLN)' },
  { code: 'CZK', label: 'Czech Koruna (CZK)' },
  { code: 'INR', label: 'Indian Rupee (INR)' },
  { code: 'JPY', label: 'Japanese Yen (JPY)' },
  { code: 'CNY', label: 'Chinese Yuan (CNY)' },
  { code: 'HKD', label: 'Hong Kong Dollar (HKD)' },
  { code: 'SGD', label: 'Singapore Dollar (SGD)' },
  { code: 'NZD', label: 'New Zealand Dollar (NZD)' },
  { code: 'ZAR', label: 'South African Rand (ZAR)' },
  { code: 'BRL', label: 'Brazilian Real (BRL)' },
  { code: 'MXN', label: 'Mexican Peso (MXN)' },
  { code: 'AED', label: 'UAE Dirham (AED)' },
]

/** Currencies that are not normally quoted with two decimals. */
const ZERO_DECIMAL_CURRENCIES = new Set(['JPY'])

const PRINT_CSS = `
.invoice-print-panel {
  display: flex;
  justify-content: center;
}
.invoice-print {
  box-sizing: border-box;
  width: 100%;
  max-width: 210mm;
  min-height: 297mm;
  padding: 10mm;
  background: #ffffff;
  color: #171717;
}
@media print {
  @page { size: A4 portrait; margin: 0; }
  .invoice-layout { display: block !important; }
  .invoice-print-hide { display: none !important; }
  .invoice-print-panel {
    border: 0 !important;
    box-shadow: none !important;
    background: #ffffff !important;
    padding: 0 !important;
  }
  .invoice-print {
    width: 210mm !important;
    max-width: none !important;
    min-height: 297mm !important;
    padding: 14mm !important;
    border: 0 !important;
    box-shadow: none !important;
    background: #ffffff !important;
  }
  .invoice-print * { color: #000000 !important; background: transparent !important; }
  .invoice-print .invoice-rule { border-color: #000000 !important; }
}
`

function formatMoney(value: number, currency: string): string {
  const digits = ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value)
  } catch {
    return `${currency} ${value.toFixed(digits)}`
  }
}

function emptyState(): LineItem[] {
  return [{ id: 'line-1', description: '', quantity: '1', rate: '' }]
}

export default function InvoiceGeneratorTool({ tool }: ToolComponentProps) {
  void tool

  const rowId = useRef(1)
  const nextRowId = () => {
    rowId.current += 1
    return `line-${rowId.current}`
  }

  const [sellerName, setSellerName] = useState('')
  const [sellerAddress, setSellerAddress] = useState('')
  const [sellerEmail, setSellerEmail] = useState('')
  const [buyerName, setBuyerName] = useState('')
  const [buyerAddress, setBuyerAddress] = useState('')
  const [invoiceNumber, setInvoiceNumber] = useState('INV-0001')
  const [invoiceDate, setInvoiceDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [items, setItems] = useState<LineItem[]>(emptyState())
  const [taxRate, setTaxRate] = useState('0')
  const [discountMode, setDiscountMode] = useState<DiscountMode>('percent')
  const [discountValue, setDiscountValue] = useState('0')
  const [notes, setNotes] = useState('')
  const [paymentTerms, setPaymentTerms] = useState('Payment due within 14 days.')

  const result = useMemo(() => {
    try {
      const subtotal = round2(
        items.reduce(
          (sum, item) => sum + toNumber(item.quantity) * toNumber(item.rate),
          0,
        ),
      )
      const rawDiscount =
        discountMode === 'percent'
          ? (subtotal * toNumber(discountValue)) / 100
          : toNumber(discountValue)
      const discount = round2(clamp(rawDiscount, 0, subtotal))
      const taxable = round2(subtotal - discount)
      const tax = round2((taxable * toNumber(taxRate)) / 100)
      const total = round2(taxable + tax)
      return { subtotal, discount, taxable, tax, total, amountDue: total, error: null }
    } catch (error) {
      return {
        subtotal: 0,
        discount: 0,
        taxable: 0,
        tax: 0,
        total: 0,
        amountDue: 0,
        error: error instanceof Error ? error.message : 'Could not calculate the invoice totals.',
      }
    }
  }, [items, discountMode, discountValue, taxRate])

  const invoiceText = useMemo(() => {
    const lines: string[] = []
    lines.push(`INVOICE ${invoiceNumber || 'INV-0001'}`)
    lines.push(`Date: ${invoiceDate || '—'}`)
    lines.push(`Due: ${dueDate || '—'}`)
    lines.push('')
    lines.push('FROM')
    if (sellerName) lines.push(sellerName)
    if (sellerAddress) lines.push(sellerAddress)
    if (sellerEmail) lines.push(sellerEmail)
    lines.push('')
    lines.push('BILL TO')
    if (buyerName) lines.push(buyerName)
    if (buyerAddress) lines.push(buyerAddress)
    lines.push('')
    lines.push('LINE ITEMS')
    if (items.length === 0) {
      lines.push('(no line items)')
    } else {
      items.forEach((item, index) => {
        const amount = round2(toNumber(item.quantity) * toNumber(item.rate))
        lines.push(
          `${index + 1}. ${item.description || 'Item'} — ${toNumber(item.quantity)} × ${formatMoney(
            toNumber(item.rate),
            currency,
          )} = ${formatMoney(amount, currency)}`,
        )
      })
    }
    lines.push('')
    lines.push(`Subtotal: ${formatMoney(result.subtotal, currency)}`)
    if (result.discount > 0) {
      lines.push(
        `Discount${
          discountMode === 'percent' ? ` (${toNumber(discountValue)}%)` : ''
        }: -${formatMoney(result.discount, currency)}`,
      )
    }
    if (toNumber(taxRate) > 0) {
      lines.push(`Tax (${toNumber(taxRate)}%): ${formatMoney(result.tax, currency)}`)
    }
    lines.push(`Total: ${formatMoney(result.total, currency)}`)
    lines.push(`Amount due: ${formatMoney(result.amountDue, currency)}`)
    if (paymentTerms) {
      lines.push('')
      lines.push(`PAYMENT TERMS`)
      lines.push(paymentTerms)
    }
    if (notes) {
      lines.push('')
      lines.push('NOTES')
      lines.push(notes)
    }
    return lines.join('\n')
  }, [
    invoiceNumber,
    invoiceDate,
    dueDate,
    sellerName,
    sellerAddress,
    sellerEmail,
    buyerName,
    buyerAddress,
    items,
    currency,
    result,
    discountMode,
    discountValue,
    taxRate,
    paymentTerms,
    notes,
  ])

  const invoiceData = useMemo(
    () => ({
      invoiceNumber: invoiceNumber || 'INV-0001',
      invoiceDate,
      dueDate,
      currency,
      from: { name: sellerName, address: sellerAddress, email: sellerEmail },
      to: { name: buyerName, address: buyerAddress },
      lineItems: items.map((item) => ({
        description: item.description,
        quantity: toNumber(item.quantity),
        unitRate: round2(toNumber(item.rate)),
        amount: round2(toNumber(item.quantity) * toNumber(item.rate)),
      })),
      subtotal: result.subtotal,
      discount: { mode: discountMode, value: toNumber(discountValue), amount: result.discount },
      taxRate: toNumber(taxRate),
      tax: result.tax,
      total: result.total,
      amountDue: result.amountDue,
      notes,
      paymentTerms,
    }),
    [
      invoiceNumber,
      invoiceDate,
      dueDate,
      currency,
      sellerName,
      sellerAddress,
      sellerEmail,
      buyerName,
      buyerAddress,
      items,
      result,
      discountMode,
      discountValue,
      taxRate,
      notes,
      paymentTerms,
    ],
  )

  const updateItem = (id: string, field: keyof Omit<LineItem, 'id'>, value: string) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    )
  }

  const removeItem = (id: string) => {
    setItems((current) => {
      const next = current.filter((item) => item.id !== id)
      return next.length === 0 ? emptyState() : next
    })
  }

  const reset = () => {
    rowId.current = 1
    setSellerName('')
    setSellerAddress('')
    setSellerEmail('')
    setBuyerName('')
    setBuyerAddress('')
    setInvoiceNumber('INV-0001')
    setInvoiceDate('')
    setDueDate('')
    setCurrency('USD')
    setItems(emptyState())
    setTaxRate('0')
    setDiscountMode('percent')
    setDiscountValue('0')
    setNotes('')
    setPaymentTerms('Payment due within 14 days.')
  }

  return (
    <div className="flex flex-col gap-4">
      <style>{PRINT_CSS}</style>

      {result.error && (
        <ErrorState
          title="Invoice totals could not be calculated"
          message={result.error}
          onRetry={reset}
        />
      )}

      <div className="invoice-layout grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="invoice-print-hide min-w-0">
          <Panel title="Invoice details" accent="yellow" bodyClassName="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <label className="label" htmlFor="inv-seller-name">
                  Your / business name
                </label>
                <input
                  id="inv-seller-name"
                  className="input"
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  placeholder="Northwind Studio"
                />
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="inv-seller-email">
                  Your email
                </label>
                <input
                  id="inv-seller-email"
                  className="input"
                  type="email"
                  value={sellerEmail}
                  onChange={(e) => setSellerEmail(e.target.value)}
                  placeholder="hello@northwind.studio"
                />
              </div>
            </div>

            <div className="min-w-0">
              <label className="label" htmlFor="inv-seller-address">
                Your address
              </label>
              <textarea
                id="inv-seller-address"
                className="textarea"
                rows={2}
                value={sellerAddress}
                onChange={(e) => setSellerAddress(e.target.value)}
                placeholder={'14 Market Street\nBristol BS1 4QD'}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <label className="label" htmlFor="inv-buyer-name">
                  Bill to (customer name)
                </label>
                <input
                  id="inv-buyer-name"
                  className="input"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Acme Coffee Ltd"
                />
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="inv-currency">
                  Currency
                </label>
                <select
                  id="inv-currency"
                  className="select"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {CURRENCIES.map((entry) => (
                    <option key={entry.code} value={entry.code}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="min-w-0">
              <label className="label" htmlFor="inv-buyer-address">
                Bill to address
              </label>
              <textarea
                id="inv-buyer-address"
                className="textarea"
                rows={2}
                value={buyerAddress}
                onChange={(e) => setBuyerAddress(e.target.value)}
                placeholder={'221B Baker Street\nLondon NW1 6XE'}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="min-w-0">
                <label className="label" htmlFor="inv-number">
                  Invoice number
                </label>
                <input
                  id="inv-number"
                  className="input font-mono"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="INV-0001"
                />
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="inv-date">
                  Invoice date
                </label>
                <input
                  id="inv-date"
                  className="input"
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                />
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="inv-due">
                  Due date
                </label>
                <input
                  id="inv-due"
                  className="input"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <fieldset className="border-2 border-ink-200 p-3">
              <legend className="px-1 font-display text-xs font-bold uppercase tracking-wider">
                Line items
              </legend>
              <div className="flex flex-col gap-2">
                {items.map((item, index) => (
                  <div key={item.id} className="flex flex-wrap items-end gap-2">
                    <div className="min-w-[160px] flex-1">
                      <label className="label" htmlFor={`${item.id}-desc`}>
                        Item {index + 1} description
                      </label>
                      <input
                        id={`${item.id}-desc`}
                        className="input"
                        value={item.description}
                        onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                        placeholder="Brand identity design"
                      />
                    </div>
                    <div className="w-[88px]">
                      <label className="label" htmlFor={`${item.id}-qty`}>
                        Qty
                      </label>
                      <input
                        id={`${item.id}-qty`}
                        className="input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                      />
                    </div>
                    <div className="w-[120px]">
                      <label className="label" htmlFor={`${item.id}-rate`}>
                        Unit rate
                      </label>
                      <input
                        id={`${item.id}-rate`}
                        className="input"
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.rate}
                        onChange={(e) => updateItem(item.id, 'rate', e.target.value)}
                        placeholder="0.00"
                      />
                    </div>
                    <IconButton
                      label={`Remove line item ${index + 1}`}
                      variant="danger"
                      onClick={() => removeItem(item.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </IconButton>
                  </div>
                ))}
              </div>
              <div className="mt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="h-4 w-4" aria-hidden />}
                  onClick={() =>
                    setItems((current) => [
                      ...current,
                      { id: nextRowId(), description: '', quantity: '1', rate: '' },
                    ])
                  }
                >
                  Add line item
                </Button>
              </div>
            </fieldset>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="min-w-0">
                <label className="label" htmlFor="inv-tax">
                  Tax rate (%)
                </label>
                <input
                  id="inv-tax"
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                />
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="inv-discount-mode">
                  Discount type
                </label>
                <select
                  id="inv-discount-mode"
                  className="select"
                  value={discountMode}
                  onChange={(e) => setDiscountMode(e.target.value as DiscountMode)}
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="fixed">Fixed amount</option>
                </select>
              </div>
              <div className="min-w-0">
                <label className="label" htmlFor="inv-discount">
                  Discount {discountMode === 'percent' ? '(%)' : '(amount)'}
                </label>
                <input
                  id="inv-discount"
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                />
              </div>
            </div>

            <div className="min-w-0">
              <label className="label" htmlFor="inv-terms">
                Payment terms
              </label>
              <input
                id="inv-terms"
                className="input"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                placeholder="Payment due within 14 days."
              />
            </div>

            <div className="min-w-0">
              <label className="label" htmlFor="inv-notes">
                Notes
              </label>
              <textarea
                id="inv-notes"
                className="textarea"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Late payments accrue 2% interest per month."
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                icon={<Printer className="h-4 w-4" aria-hidden />}
                onClick={() => window.print()}
              >
                Print / Save as PDF
              </Button>
              <Button variant="ghost" onClick={reset}>
                Reset invoice
              </Button>
            </div>
            <p className="hint">
              &ldquo;Print / Save as PDF&rdquo; opens your browser&rsquo;s print dialog. In that
              dialog choose <strong>Save as PDF</strong> as the destination to download the invoice.
            </p>
          </Panel>
        </div>

        <div className="min-w-0">
          <div className="invoice-print-panel border-2 border-ink bg-card">
            <div className="invoice-print">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4 invoice-rule">
                <div className="min-w-0">
                  <div className="font-display text-3xl font-bold uppercase tracking-wide">
                    Invoice
                  </div>
                  <div className="mt-1 font-mono text-sm">{invoiceNumber || 'INV-0001'}</div>
                </div>
                <div className="text-right font-mono text-sm">
                  <div>Date: {invoiceDate || '—'}</div>
                  <div>Due: {dueDate || '—'}</div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-8">
                <div className="min-w-[200px] flex-1">
                  <div className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                    From
                  </div>
                  <div className="mt-1 whitespace-pre-wrap font-bold">{sellerName || '—'}</div>
                  <div className="whitespace-pre-wrap text-sm">{sellerAddress}</div>
                  <div className="break-words text-sm">{sellerEmail}</div>
                </div>
                <div className="min-w-[200px] flex-1">
                  <div className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                    Bill to
                  </div>
                  <div className="mt-1 whitespace-pre-wrap font-bold">{buyerName || '—'}</div>
                  <div className="whitespace-pre-wrap text-sm">{buyerAddress}</div>
                </div>
              </div>

              <table className="mt-6 w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-ink text-left invoice-rule">
                    <th className="py-2 pr-3 font-display text-xs uppercase tracking-wider">
                      Description
                    </th>
                    <th className="w-[70px] py-2 pr-3 text-right font-display text-xs uppercase tracking-wider">
                      Qty
                    </th>
                    <th className="w-[110px] py-2 pr-3 text-right font-display text-xs uppercase tracking-wider">
                      Rate
                    </th>
                    <th className="w-[130px] py-2 text-right font-display text-xs uppercase tracking-wider">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td className="py-3 text-ink-400" colSpan={4}>
                        No line items yet.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id} className="border-b border-ink-200">
                        <td className="py-2 pr-3">{item.description || 'Item'}</td>
                        <td className="py-2 pr-3 text-right font-mono">
                          {toNumber(item.quantity)}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono">
                          {formatMoney(toNumber(item.rate), currency)}
                        </td>
                        <td className="py-2 text-right font-mono">
                          {formatMoney(
                            round2(toNumber(item.quantity) * toNumber(item.rate)),
                            currency,
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <div className="mt-6 flex justify-end">
                <div className="w-full max-w-[320px]">
                  <div className="flex justify-between border-b border-ink-200 py-1.5 text-sm">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatMoney(result.subtotal, currency)}</span>
                  </div>
                  <div className="flex justify-between border-b border-ink-200 py-1.5 text-sm">
                    <span>
                      Discount
                      {discountMode === 'percent' && toNumber(discountValue) > 0
                        ? ` (${toNumber(discountValue)}%)`
                        : ''}
                    </span>
                    <span className="font-mono">
                      −{formatMoney(result.discount, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-ink-200 py-1.5 text-sm">
                    <span>Tax ({toNumber(taxRate)}%)</span>
                    <span className="font-mono">{formatMoney(result.tax, currency)}</span>
                  </div>
                  <div className="flex justify-between border-b-2 border-ink py-2 font-bold invoice-rule">
                    <span>Total</span>
                    <span className="font-mono">{formatMoney(result.total, currency)}</span>
                  </div>
                  <div className="flex justify-between py-2 font-bold">
                    <span>Amount due</span>
                    <span className="font-mono">{formatMoney(result.amountDue, currency)}</span>
                  </div>
                </div>
              </div>

              {paymentTerms && (
                <div className="mt-8">
                  <div className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                    Payment terms
                  </div>
                  <p className="mt-1 text-sm">{paymentTerms}</p>
                </div>
              )}

              {notes && (
                <div className="mt-4">
                  <div className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                    Notes
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{notes}</p>
                </div>
              )}

              <div className="mt-10 border-t-2 border-ink pt-3 text-center font-mono text-xs invoice-rule">
                {sellerName || 'Your business'} · {sellerEmail || 'your@email.com'}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton value={invoiceText} label="Copy invoice as text" size="sm" />
            <Button
              size="sm"
              icon={<Download className="h-4 w-4" aria-hidden />}
              onClick={() =>
                downloadJson(invoiceData, `${safeFilename(invoiceNumber || 'invoice')}.json`)
              }
            >
              Download JSON
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Download className="h-4 w-4" aria-hidden />}
              onClick={() =>
                downloadText(
                  invoiceText,
                  `${safeFilename(invoiceNumber || 'invoice')}.txt`,
                  'text/plain;charset=utf-8',
                )
              }
            >
              Download .txt
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
