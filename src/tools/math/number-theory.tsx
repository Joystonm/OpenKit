import { useMemo, useState } from 'react'
import { StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  Field,
  MathShell,
  Note,
  Working,
  digitCount,
  euclidSteps,
  fmtBig,
  gcdBigInt,
  lcmBigInt,
  parseBigIntString,
} from './ui'

/* ------------------------------------------------------------------ */
/* Shared low-level maths                                              */
/* ------------------------------------------------------------------ */

/** Modular exponentiation: base^exp mod mod, using BigInt. */
function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n
  let b = base % mod
  let e = exp
  while (e > 0n) {
    if (e % 2n === 1n) result = (result * b) % mod
    b = (b * b) % mod
    e /= 2n
  }
  return result
}

/** Primes up to 200 000 — used for trial division and the sieve. */
const SMALL_PRIMES: number[] = (() => {
  const limit = 200_000
  const sieve = new Uint8Array(limit + 1)
  sieve.fill(1)
  sieve[0] = 0
  sieve[1] = 0
  for (let i = 2; i * i <= limit; i += 1) {
    if (sieve[i]) {
      for (let j = i * i; j <= limit; j += i) sieve[j] = 0
    }
  }
  const primes: number[] = []
  for (let i = 2; i <= limit; i += 1) if (sieve[i]) primes.push(i)
  return primes
})()

/** The largest n we will trial-divide. Above this we use Miller–Rabin. */
const TRIAL_DIVISION_LIMIT = 10_000_000_000n

/** Bases that make Miller–Rabin deterministic below 3.3 × 10^24. */
const MILLER_RABIN_BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n]

interface PrimeVerdict {
  prime: boolean
  certain: boolean
  steps: string[]
  factorisation: bigint[]
  smallestFactor: bigint | null
}

/** Full trial-division factorisation of n (n ≥ 2). */
function factorise(n: bigint): bigint[] {
  const factors: bigint[] = []
  let rest = n
  for (const p of SMALL_PRIMES) {
    const prime = BigInt(p)
    if (prime * prime > rest) break
    while (rest % prime === 0n) {
      factors.push(prime)
      rest /= prime
    }
  }
  if (rest > 1n) factors.push(rest)
  return factors
}

/** Decide whether n is prime, showing the work either way. */
function checkPrime(n: bigint): PrimeVerdict {
  const steps: string[] = []

  if (n < 2n) {
    steps.push(`${n} is smaller than 2, and 0 and 1 are not prime.`)
    return { prime: false, certain: true, steps, factorisation: [], smallestFactor: null }
  }
  if (n === 2n || n === 3n) {
    steps.push(`${n} is one of the only two even/odd primes below 4, so it is prime.`)
    return { prime: true, certain: true, steps, factorisation: [n], smallestFactor: n }
  }
  if (n % 2n === 0n) {
    steps.push(`${n} is even and greater than 2, so it is not prime.`)
    return { prime: false, certain: true, steps, factorisation: factorise(n), smallestFactor: 2n }
  }

  if (n <= TRIAL_DIVISION_LIMIT) {
    const root = Math.sqrt(Number(n))
    steps.push(`Step 1 — trial division up to √n = ${root.toFixed(4)}`)
    steps.push('Test every prime p ≤ √n; if one divides n exactly, n is composite.')
    const tested: number[] = []
    let divisor: bigint | null = null
    for (const p of SMALL_PRIMES) {
      if (p > root) break
      tested.push(p)
      if (n % BigInt(p) === 0n) {
        divisor = BigInt(p)
        break
      }
    }
    const shown = tested.slice(0, 25).join(', ')
    steps.push(
      `Primes tested: ${shown}${tested.length > 25 ? ' …' : ''} (${tested.length} in total)`,
    )
    if (divisor) {
      const factors = factorise(n)
      steps.push(
        `Result: ${divisor} divides ${n} exactly, so n is composite. Full factorisation: ${factors
          .map((f) => f.toString())
          .join(' × ')}`,
      )
      return { prime: false, certain: true, steps, factorisation: factors, smallestFactor: divisor }
    }
    steps.push('Result: no prime p ≤ √n divides n exactly, so n is prime.')
    return { prime: true, certain: true, steps, factorisation: [n], smallestFactor: null }
  }

  // Miller–Rabin for large n.
  steps.push(
    `Step 1 — n is larger than 10^10, so trial division would need ${Math.floor(
      Math.sqrt(Number(n)),
    ).toLocaleString('en-GB')} checks.`,
  )
  steps.push('Step 2 — Miller–Rabin probable prime test.')
  steps.push('Write n − 1 = d · 2^s with d odd.')
  let d = n - 1n
  let s = 0n
  while (d % 2n === 0n) {
    d /= 2n
    s += 1n
  }
  steps.push(`n − 1 = ${n - 1n} = ${d} × 2^${s}  →  d = ${d}, s = ${s}`)

  let allPassed = true
  for (const a of MILLER_RABIN_BASES) {
    if (a % n === 0n) continue
    let x = modPow(a, d, n)
    const chain: string[] = [`base a = ${a}:  a^d mod n = ${x}`]
    if (x === 1n || x === n - 1n) {
      chain.push('x is 1 or n − 1 → this base passes')
      steps.push(chain.join('   |   '))
      continue
    }
    let passed = false
    const squares: string[] = []
    for (let i = 1n; i < s; i += 1n) {
      x = (x * x) % n
      squares.push(String(x))
      if (x === n - 1n) {
        passed = true
        break
      }
    }
    if (passed) {
      chain.push(`squaring gave n − 1 → this base passes (${squares.join(', ')})`)
    } else {
      chain.push(`squaring never reached n − 1 (${squares.join(', ')}) → n is composite`)
      allPassed = false
    }
    steps.push(chain.join('   |   '))
    if (!allPassed) break
  }

  if (allPassed) {
    steps.push(
      `Result: all ${MILLER_RABIN_BASES.length} bases passed, so n is prime (certain below 3.3 × 10^24).`,
    )
    return { prime: true, certain: true, steps, factorisation: [n], smallestFactor: null }
  }
  steps.push('Result: at least one base failed, so n is composite.')
  const factors = factorise(n)
  return { prime: false, certain: true, steps, factorisation: factors, smallestFactor: factors[0] ?? null }
}

/* ------------------------------------------------------------------ */
/* GCD & LCM                                                           */
/* ------------------------------------------------------------------ */

function GcdTool() {
  const [a, setA] = useState('48')
  const [b, setB] = useState('18')

  const parsed = useMemo(() => {
    const first = parseBigIntString(a)
    const second = parseBigIntString(b)
    if (first === null) return { error: 'Enter whole numbers for A (digits only, no decimals).' }
    if (second === null) return { error: 'Enter whole numbers for B (digits only, no decimals).' }
    return { error: null as string | null, first, second }
  }, [a, b])

  const result = useMemo(() => {
    if (parsed.error || parsed.first === undefined || parsed.second === undefined) return null
    const { first, second } = parsed
    const gcd = gcdBigInt(first, second)
    const steps = euclidSteps(first, second)
    const report = [
      `GCD(${first}, ${second}) = ${gcd}`,
      '',
      ...steps,
      '',
      `LCM(${first}, ${second}) = ${lcmBigInt(first, second)}`,
    ].join('\n')
    return { gcd, lcm: lcmBigInt(first, second), steps, report }
  }, [parsed])

  return (
    <MathShell
      inputTitle="Two integers"
      outputTitle="Greatest common divisor"
      error={parsed.error}
      input={
        <>
          <Field
            label="A"
            value={a}
            onChange={setA}
            inputMode="numeric"
            placeholder="48"
            hint="Any size of whole number — BigInt arithmetic is used."
          />
          <Field
            label="B"
            value={b}
            onChange={setB}
            inputMode="numeric"
            placeholder="18"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => { setA('48'); setB('18') }}>
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setA('270')
                setB('192')
              }}
            >
              Example
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox label="GCD" value={fmtBig(result.gcd)} tone="yellow" />
              <StatBox label="LCM" value={fmtBig(result.lcm)} tone="blue" />
              <StatBox label="gcd × lcm" value={fmtBig(result.gcd * result.lcm)} />
            </StatRow>
            <Note tone="mint">
              The Euclidean algorithm repeatedly replaces (a, b) with (b, a mod b). The last non-zero
              remainder is the GCD.
            </Note>
            <Working steps={result.steps} title="Euclidean algorithm" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

function LcmTool() {
  const [a, setA] = useState('4')
  const [b, setB] = useState('6')

  const parsed = useMemo(() => {
    const first = parseBigIntString(a)
    const second = parseBigIntString(b)
    if (first === null) return { error: 'Enter whole numbers for A (digits only, no decimals).' }
    if (second === null) return { error: 'Enter whole numbers for B (digits only, no decimals).' }
    return { error: null as string | null, first, second }
  }, [a, b])

  const result = useMemo(() => {
    if (parsed.error || parsed.first === undefined || parsed.second === undefined) return null
    const { first, second } = parsed
    const gcd = gcdBigInt(first, second)
    const lcm = lcmBigInt(first, second)
    const steps = euclidSteps(first, second)
    const product = (first < 0n ? -first : first) * (second < 0n ? -second : second)
    steps.push('LCM = |A × B| ÷ GCD')
    steps.push(`LCM = ${product} ÷ ${gcd} = ${lcm}`)
    const report = [
      `LCM(${first}, ${second}) = ${lcm}`,
      `GCD(${first}, ${second}) = ${gcd}`,
      '',
      ...steps,
    ].join('\n')
    return { gcd, lcm, product, steps, report }
  }, [parsed])

  return (
    <MathShell
      inputTitle="Two integers"
      outputTitle="Least common multiple"
      error={parsed.error}
      input={
        <>
          <Field
            label="A"
            value={a}
            onChange={setA}
            inputMode="numeric"
            placeholder="4"
          />
          <Field
            label="B"
            value={b}
            onChange={setB}
            inputMode="numeric"
            placeholder="6"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => { setA('4'); setB('6') }}>
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setA('12')
                setB('18')
              }}
            >
              Example
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox label="LCM" value={fmtBig(result.lcm)} tone="yellow" />
              <StatBox label="GCD" value={fmtBig(result.gcd)} tone="blue" />
              <StatBox label="|A × B|" value={fmtBig(result.product)} />
            </StatRow>
            <Note tone="mint">
              The least common multiple is the smallest positive number divisible by both A and B.
              LCM = |A × B| ÷ GCD.
            </Note>
            <Working steps={result.steps} title="Derivation" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Prime checker                                                       */
/* ------------------------------------------------------------------ */

function PrimeCheckerTool() {
  const [value, setValue] = useState('97')

  const parsed = useMemo(() => {
    const n = parseBigIntString(value)
    if (n === null) return { error: 'Enter a whole number (digits only, no decimals).' }
    if (n < 0n) return { error: 'Primes are positive — enter a whole number of 2 or more.' }
    return { error: null as string | null, n }
  }, [value])

  const result = useMemo(() => {
    if (parsed.error || parsed.n === undefined) return null
    const verdict = checkPrime(parsed.n)
    const report = [
      `${parsed.n} is ${verdict.prime ? 'PRIME' : 'NOT PRIME'}`,
      '',
      ...verdict.steps,
    ].join('\n')
    return { ...verdict, report }
  }, [parsed])

  return (
    <MathShell
      inputTitle="A whole number"
      outputTitle="Verdict"
      error={parsed.error}
      input={
        <>
          <Field
            label="Number"
            value={value}
            onChange={setValue}
            inputMode="numeric"
            placeholder="97"
            hint="Trial division is used up to 10^10, then a deterministic Miller–Rabin test."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setValue('97')}>
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                // 2^61 − 1, a Mersenne prime. It is larger than 10^10, so it
                // exercises the Miller–Rabin branch rather than trial division.
                setValue('2305843009213693951')
              }}
            >
              Large prime
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValue('561')
              }}
            >
              Carmichael
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <div
              className={`border-2 border-ink px-4 py-3 font-display text-lg font-bold ${
                result.prime ? 'bg-accent-mint' : 'bg-accent-coral/40'
              }`}
            >
              {result.prime
                ? `${parsed.n?.toString()} is a prime number.`
                : `${parsed.n?.toString()} is not a prime number.`}
            </div>
            {result.factorisation.length > 1 && (
              <StatRow>
                <StatBox
                  label="Factorisation"
                  value={result.factorisation.map((f) => f.toString()).join(' × ')}
                  tone="yellow"
                />
              </StatRow>
            )}
            <Working steps={result.steps} title="How we know" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Prime generator (Sieve of Eratosthenes)                            */
/* ------------------------------------------------------------------ */

const SIEVE_CAP = 1_000_000

function PrimeGeneratorTool() {
  const [limit, setLimit] = useState('100')

  const parsed = useMemo(() => {
    const n = Number(limit.trim())
    if (!Number.isFinite(n) || !Number.isInteger(n)) {
      return { error: 'Enter a whole number limit.' }
    }
    if (n < 2) return { error: 'The limit must be 2 or more.' }
    if (n > SIEVE_CAP) {
      return {
        error: `The limit is capped at ${SIEVE_CAP.toLocaleString('en-GB')} so the sieve stays fast in your browser.`,
      }
    }
    return { error: null as string | null, n }
  }, [limit])

  const result = useMemo(() => {
    if (parsed.error || parsed.n === undefined) return null
    const max = parsed.n
    const sieve = new Uint8Array(max + 1)
    sieve.fill(1)
    sieve[0] = 0
    sieve[1] = 0
    const steps: string[] = []
    steps.push(`Build a table of ${max} numbers and cross out the multiples of every prime.`)
    let crossed = 0
    for (let p = 2; p * p <= max; p += 1) {
      if (!sieve[p]) continue
      steps.push(`p = ${p} is prime, so cross out ${p}², ${p}² + ${p}, ${p}² + 2${p}, …`)
      for (let multiple = p * p; multiple <= max; multiple += p) {
        if (sieve[multiple]) crossed += 1
        sieve[multiple] = 0
      }
    }
    const primes: number[] = []
    for (let i = 2; i <= max; i += 1) if (sieve[i]) primes.push(i)
    steps.push(`Every number still standing is prime — ${primes.length} primes up to ${max}.`)
    const report = [
      `Primes up to ${max} (${primes.length} found):`,
      primes.join(', '),
      '',
      ...steps,
    ].join('\n')
    return { primes, steps, report, max }
  }, [parsed])

  return (
    <MathShell
      inputTitle="Sieve range"
      outputTitle="Primes found"
      error={parsed.error}
      input={
        <>
          <Field
            label="Up to"
            value={limit}
            onChange={setLimit}
            inputMode="numeric"
            placeholder="100"
            hint={`Sieve of Eratosthenes. The limit is capped at ${SIEVE_CAP.toLocaleString('en-GB')}.`}
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setLimit('100')}>
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setLimit('1000')
              }}
            >
              Up to 1000
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setLimit('10000')
              }}
            >
              Up to 10,000
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox label="Primes found" value={result.primes.length} tone="yellow" />
              <StatBox label="Range" value={`2 … ${result.max}`} tone="blue" />
              <StatBox
                label="Density"
                value={`${((result.primes.length / result.max) * 100).toFixed(2)}%`}
                tone="mint"
              />
              <StatBox label="Largest" value={result.primes[result.primes.length - 1] ?? '—'} />
            </StatRow>
            <div className="max-h-[320px] overflow-y-auto border-2 border-ink bg-card p-3 font-mono text-[13px] leading-relaxed">
              {result.primes.join(', ')}
            </div>
            <Working steps={result.steps} title="Sieve of Eratosthenes" />
            <CopyButton value={result.report} label="Copy primes" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Factorial                                                           */
/* ------------------------------------------------------------------ */

function FactorialTool() {
  const [value, setValue] = useState('5')

  const parsed = useMemo(() => {
    const n = parseBigIntString(value)
    if (n === null) return { error: 'Enter a whole number (digits only, no decimals).' }
    if (n < 0n) return { error: 'Factorial is only defined for non-negative whole numbers.' }
    if (n > 5000n) return { error: 'Keep n at 5000 or below so the result stays readable.' }
    return { error: null as string | null, n }
  }, [value])

  const result = useMemo(() => {
    if (parsed.error || parsed.n === undefined) return null
    const n = parsed.n
    let factorial = 1n
    const steps: string[] = []
    if (n === 0n) {
      steps.push('0! = 1 by definition (the empty product).')
    } else {
      const terms: string[] = []
      for (let i = 1n; i <= n; i += 1n) {
        factorial *= i
        terms.push(i.toString())
        if (i <= 12n || i === n) {
          steps.push(`${terms.join(' × ')} = ${factorial}`)
        }
      }
      if (n > 12n) steps.push('… (the product continues, giving the final value below).')
    }
    const report = [`${n}! = ${factorial}`, '', ...steps].join('\n')
    return { factorial, steps, report, n }
  }, [parsed])

  return (
    <MathShell
      inputTitle="n"
      outputTitle="n!"
      error={parsed.error}
      input={
        <>
          <Field
            label="Number"
            value={value}
            onChange={setValue}
            inputMode="numeric"
            placeholder="5"
            hint="0! is defined as 1. Negative numbers have no factorial."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setValue('5')}>
              Reset
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValue('10')
              }}
            >
              10!
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setValue('20')
              }}
            >
              20!
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            <StatRow>
              <StatBox label={`${result.n}!`} value={fmtBig(result.factorial)} tone="yellow" />
              <StatBox label="Digits" value={digitCount(result.factorial)} tone="blue" />
              <StatBox
                label="Trailing zeros"
                value={((): number => {
                  let count = 0
                  let rest = result.factorial
                  while (rest % 10n === 0n && rest !== 0n) {
                    count += 1
                    rest /= 10n
                  }
                  return count
                })()}
                tone="mint"
              />
            </StatRow>
            <Note tone="mint">
              n! is the product of every whole number from 1 up to n, computed here with exact BigInt
              arithmetic.
            </Note>
            <Working steps={result.steps} title="Multiplying it out" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Fibonacci                                                           */
/* ------------------------------------------------------------------ */

function fibonacciTerms(count: number, exact: boolean): string[] {
  const terms: string[] = []
  let a = 0n
  let b = 1n
  for (let i = 0; i < count; i += 1) {
    terms.push(exact ? a.toString() : String(Number(a)))
    const next = a + b
    a = b
    b = next
  }
  return terms
}

function FibonacciTool() {
  const [mode, setMode] = useState('terms')
  const [value, setValue] = useState('10')
  const [exact, setExact] = useState('yes')

  const parsed = useMemo(() => {
    const n = Number(value.trim())
    if (!Number.isInteger(n)) return { error: 'Enter a whole number.' }
    if (n < 0) return { error: 'Enter 0 or more.' }
    if (mode === 'terms' && n > 1000) {
      return { error: 'Keep the term count at 1000 or below.' }
    }
    if (mode === 'nth' && n > 100000) {
      return { error: 'Keep the term index at 100,000 or below.' }
    }
    return { error: null as string | null, n }
  }, [value, mode])

  const result = useMemo(() => {
    if (parsed.error || parsed.n === undefined) return null
    const n = parsed.n
    const useExact = exact === 'yes'
    const steps: string[] = []

    if (mode === 'terms') {
      if (n === 0) {
        steps.push('Zero terms requested — the sequence is empty.')
        return { steps, report: 'Fibonacci sequence (0 terms): empty', terms: [] as string[] }
      }
      steps.push('F(0) = 0, F(1) = 1, and F(n) = F(n−1) + F(n−2).')
      const all = fibonacciTerms(n, useExact)
      const shown = all.slice(0, 40)
      shown.forEach((term, index) => {
        if (index >= 2) {
          steps.push(
            `F(${index}) = F(${index - 1}) + F(${index - 2}) = ${all[index - 1]} + ${all[index - 2]} = ${term}`,
          )
        } else {
          steps.push(`F(${index}) = ${term}`)
        }
      })
      if (all.length > shown.length) {
        steps.push(`… ${all.length - shown.length} more terms up to F(${n - 1}).`)
      }
      const report = [`Fibonacci sequence, first ${n} terms:`, all.join(', '), '', ...steps].join('\n')
      return { steps, report, terms: all }
    }

    // nth term
    if (n === 0) {
      steps.push('F(0) = 0 by definition.')
      return { steps, report: 'F(0) = 0', terms: ['0'] }
    }
    steps.push('F(0) = 0, F(1) = 1, and F(n) = F(n−1) + F(n−2).')
    let a = 0n
    let b = 1n
    for (let i = 1n; i <= n; i += 1n) {
      const next = a + b
      a = b
      b = next
    }
    steps.push(`F(${n}) = ${a}`)
    const display = useExact ? a.toString() : String(Number(a))
    const report = [`F(${n}) = ${display}`, '', ...steps].join('\n')
    return { steps, report, terms: [display] }
  }, [parsed, mode, exact])

  return (
    <MathShell
      inputTitle="Sequence"
      outputTitle="Fibonacci numbers"
      error={parsed.error}
      settings={
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-2">
            <Button
              variant={mode === 'terms' ? 'primary' : 'default'}
              onClick={() => setMode('terms')}
            >
              First n terms
            </Button>
            <Button
              variant={mode === 'nth' ? 'primary' : 'default'}
              onClick={() => setMode('nth')}
            >
              Nth term
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={exact === 'yes' ? 'secondary' : 'ghost'}
              onClick={() => setExact('yes')}
            >
              Exact (BigInt)
            </Button>
            <Button
              variant={exact === 'no' ? 'secondary' : 'ghost'}
              onClick={() => setExact('no')}
            >
              Rounded
            </Button>
          </div>
        </div>
      }
      input={
        <>
          <Field
            label={mode === 'terms' ? 'Number of terms' : 'Term index n'}
            value={value}
            onChange={setValue}
            inputMode="numeric"
            placeholder="10"
            hint="F(0) = 0, F(1) = 1, F(2) = 1, F(3) = 2, F(4) = 3 …"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                setMode('terms')
                setValue('10')
                setExact('yes')
              }}
            >
              Reset
            </Button>
          </div>
        </>
      }
      output={
        result ? (
          <>
            {result.terms.length > 0 && (
              <StatRow>
                <StatBox
                  label={mode === 'terms' ? 'Terms' : `F(${parsed.n})`}
                  value={
                    mode === 'terms'
                      ? result.terms.length
                      : result.terms[result.terms.length - 1]
                  }
                  tone="yellow"
                />
              </StatRow>
            )}
            {mode === 'terms' && result.terms.length > 0 && (
              <div className="max-h-[240px] overflow-y-auto border-2 border-ink bg-card p-3 font-mono text-[13px] leading-relaxed">
                {result.terms.slice(0, 200).join(', ')}
                {result.terms.length > 200 ? ' …' : ''}
              </div>
            )}
            <Note tone="mint">
              {exact === 'yes'
                ? 'Exact integer arithmetic (BigInt) — every digit is correct.'
                : 'Rounded mode uses double-precision floats, so terms above 2^53 lose precision.'}
            </Note>
            <Working steps={result.steps} title="Building the sequence" />
            <CopyButton value={result.report} label="Copy working" />
          </>
        ) : null
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function NumberTheoryTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'gcd-calculator':
      return <GcdTool />
    case 'lcm-calculator':
      return <LcmTool />
    case 'prime-number-checker':
      return <PrimeCheckerTool />
    case 'prime-number-generator':
      return <PrimeGeneratorTool />
    case 'factorial-calculator':
      return <FactorialTool />
    case 'fibonacci-generator':
      return <FibonacciTool />
    default:
      return null
  }
}
