import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { CheckRow, Notice, RangeField, SelectField, TextField } from './ui'
import { createSeededRandom, cryptoRandom, slugify } from './random-lib'
import type { RandomSource } from './random-lib'

const FIRST_NAMES = [
  'Ada', 'Amara', 'Anders', 'Anika', 'Asha', 'Beatriz', 'Callum', 'Carmen',
  'Cedric', 'Chidi', 'Clara', 'Dario', 'Delphine', 'Eamon', 'Elena', 'Emeka',
  'Esme', 'Farah', 'Felix', 'Fiona', 'Gareth', 'Greta', 'Hugo', 'Imani',
  'Ines', 'Iris', 'Jasper', 'Jonah', 'Kaito', 'Kenji', 'Leila', 'Linus',
  'Lorenzo', 'Maeve', 'Malik', 'Marisol', 'Nadia', 'Nikolai', 'Oisin', 'Omar',
  'Priya', 'Quinn', 'Rafael', 'Rania', 'Ravi', 'Rosa', 'Soren', 'Suki',
  'Tomas', 'Uma', 'Vera', 'Wren', 'Xavier', 'Yara', 'Yusuf', 'Zara',
]

const LAST_NAMES = [
  'Abbott', 'Adeyemi', 'Almeida', 'Ashworth', 'Bakker', 'Bannerjee', 'Bello',
  'Calloway', 'Castellan', 'Chandra', 'Cortland', 'Dalgaard', 'Delacroix',
  'Eastwood', 'Ellery', 'Fairweather', 'Fenwick', 'Gallardo', 'Greenwood',
  'Halvorsen', 'Hartnell', 'Hollingsworth', 'Iversen', 'Jankowski', 'Kaminski',
  'Keating', 'Lindqvist', 'Marchetti', 'Merriweather', 'Nakamura', 'Novotny',
  'Oakenshott', 'Pemberton', 'Quilliam', 'Rasmussen', 'Ravensworth', 'Sandoval',
  'Sinclair', 'Strandberg', 'Tavares', 'Thackeray', 'Underhill', 'Vasquez',
  'Wainwright', 'Weatherby', 'Whitlock', 'Yamamoto', 'Zabala', 'Zieliński',
]

const STREET_NAMES = [
  'Maple Street', 'Oak Avenue', 'Cedar Lane', 'Birch Court', 'Willow Way',
  'Aspen Drive', 'Sycamore Row', 'Hazel Close', 'Juniper Path', 'Rowan Walk',
  'Alder Terrace', 'Chestnut Rise', 'Laurel Crescent', 'Poplar Gardens',
]

const US_CITIES = [
  'Ashford', 'Brindle Bay', 'Calloway', 'Dunmore', 'Eastport', 'Fairview',
  'Glenmere', 'Hartwell', 'Ivanhoe', 'Jarrow', 'Kestrel Bay', 'Larkspur',
  'Marlow', 'Northfield', 'Oakvale', 'Pinehurst', 'Quarrow', 'Redhill',
  'Stonebrook', 'Thornbury', 'Ulverton', 'Vantage', 'Westmere', 'Yarrow',
]

const UK_CITIES = [
  'Ashbourne', 'Bramley', 'Calder Vale', 'Draycott', 'Elmswell', 'Fenwick',
  'Gretton', 'Harrowden', 'Ingleby', 'Jorvik', 'Kirkstall', 'Langmere',
  'Marbury', 'Norbridge', 'Osterley', 'Pendleton', 'Quorndon', 'Ryehurst',
  'Stowmarket', 'Thurlby', 'Ulceby', 'Vellacott', 'Wexcombe', 'Yarnton',
]

const US_STATES = [
  'AL', 'AZ', 'CA', 'CO', 'CT', 'FL', 'GA', 'IA', 'ID', 'IL', 'IN', 'KS',
  'LA', 'MA', 'MD', 'ME', 'MI', 'MN', 'MO', 'NC', 'NE', 'NJ', 'NM', 'NV',
  'NY', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'TN', 'TX', 'UT', 'VA', 'VT',
  'WA', 'WI',
]

const COMPANY_HEADS = [
  'Northwind', 'Brightpath', 'Ironwood', 'Copperfield', 'Silverlake',
  'Redstone', 'Clearwater', 'Foxglove', 'Stonebridge', 'Greenfield',
  'Highwater', 'Larkspur', 'Marlowe', 'Palefire', 'Quarrystone', 'Redwood',
]

const COMPANY_TAILS = [
  'Analytics', 'Logistics', 'Laboratories', 'Studios', 'Industries', 'Systems',
  'Partners', 'Works', 'Collective', 'Trading', 'Robotics', 'Publishing',
]

const JOB_TITLES = [
  'Data Analyst', 'Operations Manager', 'Software Engineer', 'Product Designer',
  'Research Associate', 'Account Manager', 'Logistics Coordinator', 'Lab Technician',
  'Content Strategist', 'Customer Success Lead', 'Financial Analyst',
  'Policy Researcher', 'Procurement Specialist', 'Quality Engineer',
  'Site Reliability Engineer', 'Technical Writer',
]

/** Email domains reserved for documentation and examples. */
const EMAIL_DOMAINS = ['example.com', 'example.org', 'example.net']

/** A single generated record. */
interface FakeUser {
  first_name: string
  last_name: string
  email: string
  phone: string
  address: string
  city: string
  region: string
  postcode: string
  country: string
  company: string
  job_title: string
  date_of_birth: string
}

const COLUMNS: { key: keyof FakeUser; label: string }[] = [
  { key: 'first_name', label: 'First name' },
  { key: 'last_name', label: 'Last name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'address', label: 'Street address' },
  { key: 'city', label: 'City' },
  { key: 'region', label: 'Region' },
  { key: 'postcode', label: 'Postcode' },
  { key: 'country', label: 'Country' },
  { key: 'company', label: 'Company' },
  { key: 'job_title', label: 'Job title' },
  { key: 'date_of_birth', label: 'Date of birth' },
]

type Locale = 'us' | 'uk'
type OutputFormat = 'csv' | 'csv-no-header' | 'json'

/** Pick one of the enabled columns, in order. */
function activeColumns(enabled: Record<string, boolean>): { key: keyof FakeUser; label: string }[] {
  return COLUMNS.filter((column) => enabled[column.key])
}

/** Build one synthetic record. */
function makeUser(rng: RandomSource, locale: Locale, used: Set<string>): FakeUser {
  let first = rng.pick(FIRST_NAMES)
  let last = rng.pick(LAST_NAMES)
  let email = `${slugify(first)}.${slugify(last)}@${rng.pick(EMAIL_DOMAINS)}`

  // Keep the addresses unique so the sample looks like a real export.
  let guard = 0
  while (used.has(email) && guard < 50) {
    guard++
    first = rng.pick(FIRST_NAMES)
    last = rng.pick(LAST_NAMES)
    email = `${slugify(first)}.${slugify(last)}@${rng.pick(EMAIL_DOMAINS)}`
  }
  used.add(email)

  const houseNumber = 1 + rng.int(999)
  const street = rng.pick(STREET_NAMES)
  const city = locale === 'us' ? rng.pick(US_CITIES) : rng.pick(UK_CITIES)

  let phone: string
  let region: string
  let postcode: string
  let country: string

  if (locale === 'us') {
    // 555-0100 through 555-0199 is the range reserved for fictional numbers.
    phone = `(555) 01${rng.int(10)}-${String(rng.int(10000)).padStart(4, '0')}`
    region = rng.pick(US_STATES)
    postcode = String(rng.int(10000)).padStart(5, '0')
    country = 'United States'
  } else {
    // 07700 900000 to 07700 900999 is reserved by Ofcom for fiction.
    phone = `07700 ${String(900000 + rng.int(1000))}`
    region = 'United Kingdom'
    postcode = `${rng.string('ABCDEFGHJLNPQRSTUVWXYZ', 2)}${rng.int(10)} ${rng.int(10)}${rng.string('ABCDEFGHJLNPQRSTUVWXYZ', 2)}`
    country = 'United Kingdom'
  }

  const company = `${rng.pick(COMPANY_HEADS)} ${rng.pick(COMPANY_TAILS)}`

  // A birth date somewhere between 1940 and 2005.
  const year = 1940 + rng.int(66)
  const month = 1 + rng.int(12)
  const day = 1 + rng.int(28)
  const dateOfBirth = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

  return {
    first_name: first,
    last_name: last,
    email,
    phone,
    address: `${houseNumber} ${street}`,
    city,
    region,
    postcode,
    country,
    company,
    job_title: rng.pick(JOB_TITLES),
    date_of_birth: dateOfBirth,
  }
}

/** Quote a value for CSV output. */
function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

/**
 * Generate a table of clearly synthetic people.
 *
 * Everything is made up locally: the names come from word lists, the email
 * addresses use the reserved example.com domains, and the phone numbers sit
 * in the ranges that are set aside for fiction.
 */
export default function FakeDataGeneratorTool(_props: ToolComponentProps) {
  const [count, setCount] = useState(10)
  const [locale, setLocale] = useState<Locale>('us')
  const [format, setFormat] = useState<OutputFormat>('csv')
  const [seed, setSeed] = useState('')
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(COLUMNS.map((column) => [column.key, true])),
  )
  const [rows, setRows] = useState<FakeUser[]>([])

  const columns = useMemo(() => activeColumns(enabled), [enabled])

  const generate = () => {
    const rng = seed.trim() ? createSeededRandom(seed) : cryptoRandom()
    const used = new Set<string>()
    const next: FakeUser[] = []

    for (let i = 0; i < count; i++) {
      next.push(makeUser(rng, locale, used))
    }

    setRows(next)
  }

  const reset = () => {
    setCount(10)
    setLocale('us')
    setFormat('csv')
    setSeed('')
    setEnabled(Object.fromEntries(COLUMNS.map((column) => [column.key, true])))
    setRows([])
  }

  const output = useMemo(() => {
    if (rows.length === 0) return ''

    if (format === 'json') {
      const trimmed = rows.map((row) => {
        const record: Record<string, string> = {}
        for (const column of columns) record[column.key] = row[column.key]
        return record
      })
      return JSON.stringify(trimmed, null, 2)
    }

    const header = columns.map((column) => csvCell(column.label)).join(',')
    const body = rows.map((row) =>
      columns.map((column) => csvCell(row[column.key])).join(','),
    )

    return format === 'csv' ? [header, ...body].join('\n') : body.join('\n')
  }, [rows, columns, format])

  const filename = format === 'json' ? 'fake-data.json' : 'fake-data.csv'
  const mime = format === 'json' ? 'application/json' : 'text/csv'

  return (
    <ToolShell
      inputTitle="Sample settings"
      outputTitle="Fake data"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <RangeField
            label="How many rows"
            htmlFor="fd-count"
            min={1}
            max={500}
            value={count}
            onChange={setCount}
          />

          <SelectField
            label="Locale"
            htmlFor="fd-locale"
            value={locale}
            onChange={setLocale}
            options={[
              { value: 'us', label: 'United States' },
              { value: 'uk', label: 'United Kingdom' },
            ]}
            hint="Drives the phone format, postcode format and country."
          />

          <SelectField
            label="Output format"
            htmlFor="fd-format"
            value={format}
            onChange={setFormat}
            options={[
              { value: 'csv', label: 'CSV with a header row' },
              { value: 'csv-no-header', label: 'CSV without a header row' },
              { value: 'json', label: 'JSON' },
            ]}
          />

          <div className="flex flex-col gap-2 border-2 border-ink bg-card px-3 py-2">
            <span className="label">Columns</span>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {COLUMNS.map((column) => (
                <CheckRow
                  key={column.key}
                  label={column.label}
                  htmlFor={`fd-col-${column.key}`}
                  checked={enabled[column.key]}
                  onChange={(checked) => setEnabled((prev) => ({ ...prev, [column.key]: checked }))}
                />
              ))}
            </div>
          </div>

          <TextField
            label="Seed (optional)"
            htmlFor="fd-seed"
            value={seed}
            onChange={setSeed}
            placeholder="leave blank for random output"
            hint="The same seed always produces the same rows."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={generate}>
              Generate
            </Button>
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <Notice tone="blue">
            Everything is <strong>synthetic</strong>. Emails use the reserved example.com
            domains, phone numbers sit in the ranges reserved for fiction (555-0100 and
            07700&nbsp;900xxx), and the street addresses and cities are invented.
          </Notice>
        </>
      }
      output={
        <>
          {rows.length === 0 ? (
            <p className="text-sm text-ink-400">Press Generate to build a sample dataset.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[12px]">
                  <thead>
                    <tr>
                      {columns.map((column) => (
                        <th
                          key={column.key}
                          className="border-2 border-ink bg-accent-yellow px-2 py-1 font-display text-[10px] font-bold uppercase tracking-wide"
                        >
                          {column.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 12).map((row, index) => (
                      <tr key={`${index}-${row.email}`} className="border-2 border-ink bg-card">
                        {columns.map((column) => (
                          <td key={column.key} className="px-2 py-1 whitespace-nowrap">
                            {row[column.key]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {rows.length > 12 && (
                <p className="text-[12px] text-ink-500">
                  Showing the first 12 of {rows.length} rows. The download has them all.
                </p>
              )}

              <StatRow>
                <StatBox label="Rows" value={rows.length} tone="yellow" />
                <StatBox label="Columns" value={columns.length} tone="blue" />
                <StatBox label="Format" value={format === 'json' ? 'JSON' : 'CSV'} tone="mint" />
                <StatBox label="Locale" value={locale === 'us' ? 'US' : 'UK'} />
              </StatRow>

              <div className="flex flex-wrap gap-2">
                <CopyButton value={output} label="Copy data" size="sm" />
                <DownloadButton
                  value={output}
                  filename={filename}
                  mime={mime}
                  label={`Download ${format === 'json' ? '.json' : '.csv'}`}
                  size="sm"
                />
              </div>
            </>
          )}
        </>
      }
    />
  )
}
