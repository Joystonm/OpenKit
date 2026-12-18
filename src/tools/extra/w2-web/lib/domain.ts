/**
 * Host name rules.
 *
 * The limits implemented here are the ones in RFC 1034, RFC 1123 and RFC 5891:
 * 253 characters in total, 63 per label, letters, digits and hyphens inside a
 * label, and a label that never starts or ends with a hyphen.
 */

import { isKnownTld, tldType } from '../data/tlds'

export interface DomainCheck {
  rule: string
  passed: boolean
  detail: string
}

export interface DomainLabel {
  label: string
  length: number
  valid: boolean
  issue: string | null
}

export interface DomainResult {
  /** True when every hard rule passed. */
  valid: boolean
  checks: DomainCheck[]
  errors: string[]
  warnings: string[]
  labels: DomainLabel[]
  tld: string
  tldType: string | null
  tldKnown: boolean
  isIpAddress: boolean
  isPunycode: boolean
  totalLength: number
}

export const MAX_HOSTNAME_LENGTH = 253
export const MAX_LABEL_LENGTH = 63

const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/
const PUNYCODE_RE = /^xn--/i

/** True when the string looks like an IPv4 address. */
export function isIpv4(value: string): boolean {
  const match = IPV4_RE.exec(value.trim())
  if (!match) return false
  return match.slice(1).every((part) => {
    const number = Number.parseInt(part, 10)
    return number >= 0 && number <= 255
  })
}

/** True when the string looks like an IPv6 address. */
export function isIpv6(value: string): boolean {
  const text = value.trim()
  if (!text.includes(':')) return false
  if (!/^[0-9A-Fa-f:.]+$/.test(text)) return false
  const doubleColons = text.split('::').length - 1
  return doubleColons <= 1
}

/**
 * Check a host name against the DNS rules and report every rule that was
 * applied, so the user can see exactly why a name passed or failed.
 */
export function validateHostname(input: string): DomainResult {
  const hostname = input.trim().toLowerCase().replace(/\.$/, '')
  const checks: DomainCheck[] = []
  const errors: string[] = []
  const warnings: string[] = []
  const labels: DomainLabel[] = []

  if (hostname === '') {
    checks.push({
      rule: 'A host name is required',
      passed: false,
      detail: 'Nothing was entered.',
    })
    return {
      valid: false,
      checks,
      errors: ['Enter a host name such as www.example.com.'],
      warnings,
      labels,
      tld: '',
      tldType: null,
      tldKnown: false,
      isIpAddress: false,
      isPunycode: false,
      totalLength: 0,
    }
  }

  const isIp = isIpv4(hostname) || isIpv6(hostname)
  const isPunycode = hostname.split('.').some((label) => PUNYCODE_RE.test(label))

  /* ---- the whole name ------------------------------------------------- */
  const totalLength = hostname.length
  const lengthOk = totalLength <= MAX_HOSTNAME_LENGTH
  checks.push({
    rule: 'At most 253 characters in total',
    passed: lengthOk,
    detail: `${totalLength} characters`,
  })
  if (!lengthOk) errors.push(`The host name is ${totalLength} characters long; the limit is 253.`)

  /* ---- individual labels ---------------------------------------------- */
  const rawLabels = hostname.split('.')
  for (const label of rawLabels) {
    let issue: string | null = null
    let valid = true

    if (label === '') {
      issue = 'the label is empty'
      valid = false
    } else if (label.length > MAX_LABEL_LENGTH) {
      issue = `${label.length} characters (the limit is 63)`
      valid = false
    } else if (!/^[a-zA-Z0-9-]+$/.test(label)) {
      issue = 'it contains a character that is not a letter, digit or hyphen'
      valid = false
    } else if (label.startsWith('-')) {
      issue = 'it starts with a hyphen'
      valid = false
    } else if (label.endsWith('-')) {
      issue = 'it ends with a hyphen'
      valid = false
    }

    labels.push({ label, length: label.length, valid, issue })
    if (!valid) errors.push(`The label "${label}" is not valid: ${issue}.`)
  }

  const labelsOk = labels.every((label) => label.valid)
  checks.push({
    rule: 'Every label is 1–63 characters',
    passed: labels.every((label) => label.length >= 1 && label.length <= MAX_LABEL_LENGTH),
    detail: `${labels.length} label${labels.length === 1 ? '' : 's'}`,
  })
  checks.push({
    rule: 'Labels contain only letters, digits and hyphens',
    passed: labels.every((label) => /^[a-zA-Z0-9-]+$/.test(label.label)),
    detail: 'no underscores, spaces or other punctuation',
  })
  checks.push({
    rule: 'No label starts or ends with a hyphen',
    passed: labels.every((label) => !label.label.startsWith('-') && !label.label.endsWith('-')),
    detail: 'the rule that lets a name resolve in DNS',
  })
  if (!labelsOk) {
    warnings.push('Some labels break the DNS naming rules, so this name will not resolve.')
  }

  /* ---- the shape of the name ------------------------------------------ */
  const hasDot = hostname.includes('.')
  if (!hasDot) {
    warnings.push(
      'There is no dot in the name. Single-label names such as "localhost" are valid but only resolve inside a network.',
    )
  }
  checks.push({
    rule: 'The name has at least two labels',
    passed: hasDot,
    detail: hasDot ? `${rawLabels.length} labels` : 'single label',
  })

  /* ---- the top-level domain ------------------------------------------- */
  const tld = rawLabels.length > 1 ? rawLabels[rawLabels.length - 1] : ''
  const tldKnown = tld !== '' && isKnownTld(tld)
  const type = tld === '' ? null : tldType(tld)

  if (tld !== '') {
    const tldValid = /^[a-z]{2,}$/.test(tld) || PUNYCODE_RE.test(tld)
    checks.push({
      rule: 'The top-level domain is alphabetic (or punycode)',
      passed: tldValid,
      detail: tld,
    })
    if (!tldValid) {
      errors.push(`The top-level domain "${tld}" is not allowed — it must be letters only.`)
    }

    checks.push({
      rule: 'The top-level domain exists in the root zone',
      passed: tldKnown,
      detail: tldKnown ? `.${tld} is a registered top-level domain` : `.${tld} was not found in the root zone`,
    })
    if (!tldKnown) {
      warnings.push(`.${tld} is not in the IANA root zone, so this host name cannot be registered as it stands.`)
    }
  }

  /* ---- punycode ------------------------------------------------------- */
  if (isPunycode) {
    checks.push({
      rule: 'Internationalised labels are encoded as punycode',
      passed: true,
      detail: 'a label starts with "xn--"',
    })
    warnings.push(
      'This name contains a punycode label — the ASCII form of an internationalised domain name.',
    )
  }

  /* ---- IP addresses ---------------------------------------------------- */
  if (isIp) {
    checks.push({
      rule: 'The host is a domain name rather than an IP address',
      passed: false,
      detail: 'this is an IP address',
    })
    warnings.push('This is an IP address, so the DNS naming rules do not apply to it.')
  }

  const hasError = errors.length > 0
  return {
    valid: !hasError && !isIp,
    checks,
    errors,
    warnings,
    labels,
    tld,
    tldType: type,
    tldKnown,
    isIpAddress: isIp,
    isPunycode,
    totalLength,
  }
}
