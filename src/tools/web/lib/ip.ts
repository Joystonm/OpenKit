/**
 * IPv4 / IPv6 parsing, classification and CIDR maths — all local.
 *
 * IPv6 values are handled as BigInt so that CIDR ranges such as `2001:db8::/32`
 * can be counted exactly.
 */

export type IpTone = 'ok' | 'warn' | 'info'

export interface IpFinding {
  label: string
  detail: string
  tone: IpTone
}

export interface IpAnalysis {
  valid: boolean
  version: 4 | 6 | null
  error: string | null
  /** The address in its canonical form. */
  normalized: string
  /** IPv6 only — the address written out in full. */
  expanded: string
  /** IPv4 only — the 32-bit value. */
  decimal: string
  /** IPv4 only — the 32-bit value in hex. */
  hex: string
  /** The address in binary, grouped for readability. */
  binary: string
  findings: IpFinding[]
}

export interface CidrAnalysis {
  valid: boolean
  error: string | null
  version: 4 | 6 | null
  prefix: number | null
  network: string
  broadcast: string
  firstHost: string
  lastHost: string
  totalAddresses: string
  usableHosts: string
  mask: string
  findings: IpFinding[]
}

const IPV4_OCTETS = 4
const IPV4_BITS = 32
const IPV6_BITS = 128

/** Parse an IPv4 dotted-quad. Returns null when it is not a valid address. */
function parseIpv4(text: string): number[] | null {
  const parts = text.split('.')
  if (parts.length !== IPV4_OCTETS) return null
  const octets: number[] = []
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const value = Number.parseInt(part, 10)
    if (value < 0 || value > 255) return null
    octets.push(value)
  }
  return octets
}

function ipv4ToNumber(octets: number[]): number {
  return (
    ((octets[0] << 24) >>> 0) +
    ((octets[1] << 16) >>> 0) +
    ((octets[2] << 8) >>> 0) +
    octets[3]
  )
}

function numberToIpv4(value: number): string {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 0xff).join('.')
}

/** Parse an IPv6 address into its eight 16-bit groups, or null. */
function parseIpv6(text: string): number[] | null {
  let working = text.trim()
  if (working === '') return null

  // A trailing IPv4 part (e.g. ::ffff:192.168.0.1) becomes two groups.
  const lastColon = working.lastIndexOf(':')
  if (working.includes('.')) {
    if (lastColon < 0) return null
    const v4 = parseIpv4(working.slice(lastColon + 1))
    if (!v4) return null
    const high = ((v4[0] << 8) | v4[1]).toString(16)
    const low = ((v4[2] << 8) | v4[3]).toString(16)
    working = `${working.slice(0, lastColon + 1)}${high}:${low}`
  }

  const doubleIndex = working.indexOf('::')
  if (doubleIndex !== working.lastIndexOf('::')) return null

  const readGroups = (chunk: string): number[] | null => {
    if (chunk === '') return []
    const groups: number[] = []
    for (const piece of chunk.split(':')) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(piece)) return null
      groups.push(Number.parseInt(piece, 16))
    }
    return groups
  }

  if (doubleIndex >= 0) {
    const head = readGroups(working.slice(0, doubleIndex))
    const tail = readGroups(working.slice(doubleIndex + 2))
    if (!head || !tail) return null
    const missing = 8 - head.length - tail.length
    if (missing < 1) return null
    return [...head, ...new Array<number>(missing).fill(0), ...tail]
  }

  const groups = readGroups(working)
  if (!groups || groups.length !== 8) return null
  return groups
}

function ipv6ToBigInt(groups: number[]): bigint {
  let value = 0n
  for (const group of groups) {
    value = (value << 16n) | BigInt(group)
  }
  return value
}

/** The compressed form of an IPv6 address, e.g. `2001:db8::1`. */
export function compressIpv6(groups: number[]): string {
  const hex = groups.map((group) => group.toString(16))
  let bestStart = -1
  let bestLength = 0
  let currentStart = -1
  let currentLength = 0

  for (let index = 0; index <= hex.length; index += 1) {
    const isZero = index < hex.length && hex[index] === '0'
    if (isZero) {
      if (currentStart < 0) {
        currentStart = index
        currentLength = 1
      } else {
        currentLength += 1
      }
    } else {
      if (currentLength > bestLength) {
        bestStart = currentStart
        bestLength = currentLength
      }
      currentStart = -1
      currentLength = 0
    }
  }

  if (bestLength < 2) return hex.join(':')
  const head = hex.slice(0, bestStart).join(':')
  const tail = hex.slice(bestStart + bestLength).join(':')
  return `${head}::${tail}`
}

function classifyIpv4(octets: number[], value: number): IpFinding[] {
  const findings: IpFinding[] = []
  const [a, b] = octets

  const push = (label: string, detail: string, tone: IpTone) => {
    findings.push({ label, detail, tone })
  }

  if (value === 0) {
    push('Unspecified', '0.0.0.0 — the "this host on this network" address.', 'info')
  } else if (value === 0xffffffff) {
    push('Broadcast', '255.255.255.255 — the limited broadcast address.', 'warn')
  } else if (a === 127) {
    push('Loopback', '127.0.0.0/8 — traffic never leaves this machine.', 'info')
  } else if (a === 10) {
    push('Private', '10.0.0.0/8 — private network (RFC 1918).', 'warn')
  } else if (a === 172 && b >= 16 && b <= 31) {
    push('Private', '172.16.0.0/12 — private network (RFC 1918).', 'warn')
  } else if (a === 192 && b === 168) {
    push('Private', '192.168.0.0/16 — private network (RFC 1918).', 'warn')
  } else if (a === 169 && b === 254) {
    push('Link-local', '169.254.0.0/16 — link-local, often used by autoconfiguration.', 'warn')
  } else if (a === 100 && b >= 64 && b <= 127) {
    push('Carrier-grade NAT', '100.64.0.0/10 — shared address space for ISPs (RFC 6598).', 'warn')
  } else if (a === 198 && (b === 18 || b === 19)) {
    push('Benchmarking', '198.18.0.0/15 — reserved for network benchmarking.', 'info')
  } else if (a >= 224 && a <= 239) {
    push('Multicast', '224.0.0.0/4 — multicast group address.', 'info')
  } else if (a >= 240) {
    push('Reserved', '240.0.0.0/4 — reserved for future use.', 'info')
  } else {
    push('Public', 'This address is globally routable.', 'ok')
  }

  return findings
}

function classifyIpv6(groups: number[]): IpFinding[] {
  const findings: IpFinding[] = []
  const value = ipv6ToBigInt(groups)

  const inPrefix = (prefix: bigint, bits: number): boolean => {
    return (value >> BigInt(128 - bits)) === (prefix >> BigInt(128 - bits))
  }

  if (groups.every((group) => group === 0)) {
    findings.push({ label: 'Unspecified', detail: ':: — the unspecified address.', tone: 'info' })
  } else if (groups.slice(0, 7).every((group) => group === 0) && groups[7] === 1) {
    findings.push({ label: 'Loopback', detail: '::1 — traffic never leaves this machine.', tone: 'info' })
  } else if (inPrefix(0xfe800000000000000000000000000000n, 10)) {
    findings.push({ label: 'Link-local', detail: 'fe80::/10 — link-local address.', tone: 'warn' })
  } else if (inPrefix(0xfc000000000000000000000000000000n, 7)) {
    findings.push({ label: 'Unique local', detail: 'fc00::/7 — private address (RFC 4193).', tone: 'warn' })
  } else if (inPrefix(0xff000000000000000000000000000000n, 8)) {
    findings.push({ label: 'Multicast', detail: 'ff00::/8 — multicast group address.', tone: 'info' })
  } else if (inPrefix(0x20010db8000000000000000000000000n, 32)) {
    findings.push({ label: 'Documentation', detail: '2001:db8::/32 — reserved for documentation.', tone: 'info' })
  } else if (inPrefix(0x20020000000000000000000000000000n, 16)) {
    findings.push({ label: '6to4', detail: '2002::/16 — 6to4 transition address.', tone: 'info' })
  } else if (inPrefix(0x20010000000000000000000000000000n, 32)) {
    findings.push({ label: 'Teredo', detail: '2001::/32 — Teredo tunnelling address.', tone: 'info' })
  } else if (inPrefix(0x00000000000000000000ffff00000000n, 96)) {
    findings.push({
      label: 'IPv4-mapped',
      detail: '::ffff:0:0/96 — an IPv4 address in IPv6 form.',
      tone: 'info',
    })
  } else {
    findings.push({ label: 'Global unicast', detail: 'This address is globally routable.', tone: 'ok' })
  }

  return findings
}

/** Analyse a bare IP address. */
export function analyzeIp(input: string): IpAnalysis {
  const trimmed = input.trim()
  const base: IpAnalysis = {
    valid: false,
    version: null,
    error: null,
    normalized: trimmed,
    expanded: '',
    decimal: '',
    hex: '',
    binary: '',
    findings: [],
  }

  if (trimmed === '') {
    return { ...base, error: 'Enter an IP address to check.' }
  }

  if (trimmed.includes(':')) {
    const groups = parseIpv6(trimmed)
    if (!groups) {
      return { ...base, error: 'That is not a valid IPv6 address.' }
    }
    const value = ipv6ToBigInt(groups)
    const binary = value.toString(2).padStart(IPV6_BITS, '0')
    return {
      valid: true,
      version: 6,
      error: null,
      normalized: compressIpv6(groups),
      expanded: groups.map((group) => group.toString(16).padStart(4, '0')).join(':'),
      decimal: value.toString(10),
      hex: `0x${value.toString(16)}`,
      binary: binary.replace(/(.{4})/g, '$1 ').trim(),
      findings: classifyIpv6(groups),
    }
  }

  const octets = parseIpv4(trimmed)
  if (!octets) {
    const looksNumeric = /^\d{1,3}(\.\d{1,3})*$/.test(trimmed)
    return {
      ...base,
      error: looksNumeric
        ? 'Each octet must be a number between 0 and 255.'
        : 'That is not a valid IP address.',
    }
  }

  const value = ipv4ToNumber(octets)
  const binary = value.toString(2).padStart(IPV4_BITS, '0')
  const findings = classifyIpv4(octets, value)

  if (octets.some((octet) => octet > 0 && octet < 10 && String(octet).length > 1)) {
    findings.unshift({
      label: 'Leading zeros',
      detail: 'Some parsers read a leading zero as octal — avoid it in configuration files.',
      tone: 'warn',
    })
  }

  return {
    valid: true,
    version: 4,
    error: null,
    normalized: octets.join('.'),
    expanded: '',
    decimal: String(value),
    hex: `0x${value.toString(16).padStart(8, '0')}`,
    binary: binary.replace(/(.{8})/g, '$1 ').trim(),
    findings,
  }
}

/** Analyse a CIDR block such as `192.168.1.0/24` or `2001:db8::/32`. */
export function analyzeCidr(input: string): CidrAnalysis {
  const trimmed = input.trim()
  const base: CidrAnalysis = {
    valid: false,
    error: null,
    version: null,
    prefix: null,
    network: '',
    broadcast: '',
    firstHost: '',
    lastHost: '',
    totalAddresses: '',
    usableHosts: '',
    mask: '',
    findings: [],
  }

  if (trimmed === '') {
    return { ...base, error: 'Enter a CIDR block such as 192.168.1.0/24.' }
  }

  const slash = trimmed.lastIndexOf('/')
  if (slash < 0) {
    return { ...base, error: 'A CIDR block needs a prefix length, for example 192.168.1.0/24.' }
  }

  const addressPart = trimmed.slice(0, slash)
  const prefixPart = trimmed.slice(slash + 1).trim()
  if (!/^\d{1,3}$/.test(prefixPart)) {
    return { ...base, error: 'The prefix length must be a number.' }
  }
  const prefix = Number.parseInt(prefixPart, 10)

  if (addressPart.includes(':')) {
    const groups = parseIpv6(addressPart)
    if (!groups) return { ...base, error: 'That is not a valid IPv6 address.' }
    if (prefix < 0 || prefix > IPV6_BITS) {
      return { ...base, error: `An IPv6 prefix must be between 0 and ${IPV6_BITS}.` }
    }
    const value = ipv6ToBigInt(groups)
    const mask = prefix === 0 ? 0n : ((1n << BigInt(prefix)) - 1n) << BigInt(IPV6_BITS - prefix)
    const network = value & mask
    const last = network | (~mask & ((1n << BigInt(IPV6_BITS)) - 1n))
    const total = 1n << BigInt(IPV6_BITS - prefix)
    const networkGroups = bigIntToGroups(network)
    const lastGroups = bigIntToGroups(last)

    return {
      valid: true,
      error: null,
      version: 6,
      prefix,
      network: compressIpv6(networkGroups),
      broadcast: '—',
      firstHost: compressIpv6(networkGroups),
      lastHost: compressIpv6(lastGroups),
      totalAddresses: total.toString(),
      usableHosts: (total - 1n).toString(),
      mask: `/${prefix}`,
      findings: classifyIpv6(networkGroups),
    }
  }

  const octets = parseIpv4(addressPart)
  if (!octets) return { ...base, error: 'That is not a valid IPv4 address.' }
  if (prefix < 0 || prefix > IPV4_BITS) {
    return { ...base, error: `An IPv4 prefix must be between 0 and ${IPV4_BITS}.` }
  }

  const value = ipv4ToNumber(octets)
  const mask = prefix === 0 ? 0 : (0xffffffff << (IPV4_BITS - prefix)) >>> 0
  const network = (value & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0
  const total = 2 ** (IPV4_BITS - prefix)

  const findings = classifyIpv4(networkToOctets(network), network)
  if (prefix >= 31) {
    findings.push({
      label: 'Point to point',
      detail: 'A /31 or /32 leaves no usable host addresses.',
      tone: 'warn',
    })
  }

  return {
    valid: true,
    error: null,
    version: 4,
    prefix,
    network: numberToIpv4(network),
    broadcast: numberToIpv4(broadcast),
    firstHost: numberToIpv4(prefix >= 31 ? network : (network + 1) >>> 0),
    lastHost: numberToIpv4(prefix >= 31 ? broadcast : (broadcast - 1) >>> 0),
    totalAddresses: total.toLocaleString('en-US'),
    usableHosts: (prefix >= 31 ? 0 : total - 2).toLocaleString('en-US'),
    mask: `/${prefix}`,
    findings,
  }
}

function networkToOctets(value: number): number[] {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 0xff)
}

function bigIntToGroups(value: bigint): number[] {
  const groups: number[] = []
  for (let index = 0; index < 8; index += 1) {
    const shift = BigInt((7 - index) * 16)
    groups.push(Number((value >> shift) & 0xffffn))
  }
  return groups
}

/** True when `address` falls inside the given CIDR block. */
export function addressInCidr(address: string, cidr: string): boolean | null {
  const slash = cidr.lastIndexOf('/')
  if (slash < 0) return null
  const prefix = Number.parseInt(cidr.slice(slash + 1).trim(), 10)
  if (!Number.isFinite(prefix)) return null

  const networkPart = cidr.slice(0, slash)
  if (networkPart.includes(':')) {
    const networkGroups = parseIpv6(networkPart)
    const addressGroups = parseIpv6(address.trim())
    if (!networkGroups || !addressGroups || prefix < 0 || prefix > IPV6_BITS) return null
    const shift = BigInt(IPV6_BITS - prefix)
    return ipv6ToBigInt(networkGroups) >> shift === ipv6ToBigInt(addressGroups) >> shift
  }

  const networkOctets = parseIpv4(networkPart)
  const addressOctets = parseIpv4(address.trim())
  if (!networkOctets || !addressOctets || prefix < 0 || prefix > IPV4_BITS) return null
  const shift = IPV4_BITS - prefix
  return ipv4ToNumber(networkOctets) >>> shift === ipv4ToNumber(addressOctets) >>> shift
}
