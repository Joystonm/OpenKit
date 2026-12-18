import { defineTools } from '../../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Wave-two security tools.
 *
 * Everything in this group runs entirely in the browser: randomness comes from
 * `crypto.getRandomValues`, hashing from `crypto.subtle`. No entry makes a
 * network request and nothing a user types leaves the tab.
 */
export const w2SecurityTools: ToolMeta[] = defineTools([
  {
    id: 'sec-csrf-token-generator',
    name: 'CSRF Token Generator',
    slug: 'sec-csrf-token-generator',
    description:
      'Generates a cryptographically random CSRF token as hex or base64url, with the length chosen in bytes.',
    categoryId: 'security',
    icon: 'Key',
    keywords: ['csrf', 'xsrf', 'token', 'random', 'form', 'session'],
    tags: ['security', 'random', 'web'],
    aliases: [
      'generate a csrf token',
      'make a random csrf secret for my form',
      'create an xsrf token in the browser',
    ],
    featured: false,
    popular: true,
    load: () => import('./token-tools'),
  },
  {
    id: 'sec-nonce-generator',
    name: 'Nonce Generator',
    slug: 'sec-nonce-generator',
    description:
      'Generates random nonces of a chosen byte length, shown as hex and base64url with the entropy spelled out.',
    categoryId: 'security',
    icon: 'Sigma',
    keywords: ['nonce', 'random', 'salt', 'iv', 'bytes'],
    tags: ['security', 'random', 'crypto'],
    aliases: [
      'generate a nonce',
      'make random bytes as hex and base64',
      'create a one-off random value',
    ],
    featured: false,
    popular: false,
    load: () => import('./token-tools'),
  },
  {
    id: 'sec-crypto-hex-generator',
    name: 'Crypto Hex Generator',
    slug: 'sec-crypto-hex-generator',
    description:
      'Generates a random hex string of a chosen length using crypto.getRandomValues, with a live entropy estimate.',
    categoryId: 'security',
    icon: 'Hash',
    keywords: ['hex', 'random', 'entropy', 'digest', 'bytes'],
    tags: ['security', 'random', 'hex'],
    aliases: [
      'generate a random hex string',
      'how many bits of randomness does this hex string have',
      'make a long hex value from the crypto api',
    ],
    featured: false,
    popular: false,
    load: () => import('./token-tools'),
  },
  {
    id: 'sec-salted-password-hasher',
    name: 'Salted Password Hasher',
    slug: 'sec-salted-password-hasher',
    description:
      'Hashes a password with PBKDF2-SHA-256 and a fresh random salt, and writes the result as a PHC-style string.',
    categoryId: 'security',
    icon: 'ShieldCheck',
    keywords: ['pbkdf2', 'hash', 'salt', 'password', 'phc', 'kdf'],
    tags: ['security', 'password', 'hashing'],
    aliases: [
      'hash a password with pbkdf2',
      'derive a key from a password and a random salt',
      'make a pbkdf2 hash string',
    ],
    featured: false,
    popular: false,
    load: () => import('./salted-password-hasher'),
  },
  {
    id: 'sec-constant-time-compare',
    name: 'Constant-Time Compare',
    slug: 'sec-constant-time-compare',
    description:
      'Compares two values byte by byte without an early exit, so the amount of work does not depend on where they differ.',
    categoryId: 'security',
    icon: 'Scale',
    keywords: ['timing', 'compare', 'constant time', 'equality', 'bytes'],
    tags: ['security', 'timing', 'code'],
    aliases: [
      'compare two strings without a timing leak',
      'constant time equality check',
      'why is === unsafe for secrets',
    ],
    featured: false,
    popular: false,
    load: () => import('./constant-time-compare'),
  },
  {
    id: 'sec-string-obfuscator',
    name: 'String Obfuscator',
    slug: 'sec-string-obfuscator',
    description:
      'Obfuscates a short string with a reversible XOR and Base64, and de-obfuscates it again. Obfuscation, not encryption.',
    categoryId: 'security',
    icon: 'Wand2',
    keywords: ['obfuscate', 'xor', 'base64', 'encode', 'hide'],
    tags: ['security', 'text', 'encoding'],
    aliases: [
      'obfuscate a string so it is not readable',
      'xor and base64 encode some text',
      'decode an obfuscated string',
    ],
    featured: false,
    popular: false,
    load: () => import('./string-obfuscator'),
  },
  {
    id: 'sec-passphrase-entropy',
    name: 'Passphrase Entropy Estimator',
    slug: 'sec-passphrase-entropy',
    description:
      'Estimates passphrase entropy from word count, character set and length, and works out how many words a target needs.',
    categoryId: 'security',
    icon: 'Gauge',
    keywords: ['entropy', 'passphrase', 'strength', 'words', 'bits'],
    tags: ['security', 'password', 'maths'],
    aliases: [
      'how many bits of entropy does my passphrase have',
      'estimate passphrase strength',
      'how many random words do i need for 128 bits',
    ],
    featured: false,
    popular: false,
    load: () => import('./passphrase-entropy'),
  },
  {
    id: 'sec-totp-secret-generator',
    name: 'TOTP Secret Generator',
    slug: 'sec-totp-secret-generator',
    description:
      'Generates a Base32 TOTP shared secret, the matching otpauth:// URI and a QR code drawn locally.',
    categoryId: 'security',
    icon: 'QrCode',
    keywords: ['totp', 'otp', '2fa', 'mfa', 'authenticator', 'base32', 'qr'],
    tags: ['security', '2fa', 'authentication'],
    aliases: [
      'generate a totp secret for google authenticator',
      'make an otpauth uri and qr code',
      'set up two factor authentication with a qr code',
    ],
    featured: false,
    popular: false,
    load: () => import('./totp-secret-generator'),
  },
  {
    id: 'sec-sensitive-data-redactor',
    name: 'Sensitive Data Redactor',
    slug: 'sec-sensitive-data-redactor',
    description:
      'Finds and masks emails, phone numbers, card numbers, IP addresses and API keys in a block of text, type by type.',
    categoryId: 'security',
    icon: 'Eraser',
    keywords: ['redact', 'anonymise', 'mask', 'pii', 'email', 'api key'],
    tags: ['security', 'privacy', 'text'],
    aliases: [
      'remove personal data from a log',
      'mask email addresses and api keys before sharing',
      'redact sensitive information from text',
    ],
    featured: false,
    popular: true,
    load: () => import('./sensitive-data-redactor'),
  },
  {
    id: 'sec-password-pattern-checker',
    name: 'Password Pattern Checker',
    slug: 'sec-password-pattern-checker',
    description:
      'Reports structural weaknesses in a password — keyboard runs, repeats, sequences, common words and leetspeak — and nothing else.',
    categoryId: 'security',
    icon: 'Bug',
    keywords: ['password', 'pattern', 'weak', 'keyboard', 'leet', 'structure'],
    tags: ['security', 'password', 'analysis'],
    aliases: [
      'is my password built from obvious patterns',
      'check a password for keyboard runs and repeats',
      'find weak patterns in a password without sending it anywhere',
    ],
    featured: false,
    popular: false,
    load: () => import('./password-pattern-checker'),
  },
])
