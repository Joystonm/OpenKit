import { defineTools } from '../../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Wave-two text tools.
 *
 * Ten focused, purely local text utilities: ciphers, encoders, line tools,
 * character-code lookups and word analysis.
 */
export const w2TextTools: ToolMeta[] = defineTools([
  {
    id: 'text-rot13',
    name: 'ROT13 Cipher',
    slug: 'text-rot13',
    description:
      'Encode or decode text with a ROT-N Caesar cipher, from the classic ROT13 up to any rotation you choose.',
    categoryId: 'text',
    icon: 'Lock',
    keywords: ['rot13', 'caesar cipher', 'rot', 'shift', 'substitution'],
    tags: ['text', 'encoding', 'cipher'],
    aliases: [
      'apply rot13 to this text',
      'decode a rot13 message',
      'rotate letters by 13',
      'caesar cipher shift',
    ],
    featured: false,
    popular: true,
    load: () => import('./rot13'),
  },
  {
    id: 'text-json-string-escape',
    name: 'JSON String Escaper',
    slug: 'text-json-string-escape',
    description:
      'Escape text into a valid JSON string literal, or unescape a quoted JSON string back into plain characters.',
    categoryId: 'text',
    icon: 'Braces',
    keywords: ['json escape', 'string literal', 'quote', 'backslash', 'unescape'],
    tags: ['text', 'encoding', 'json'],
    aliases: [
      'escape this string for json',
      'unescape a json string',
      'turn text into a json string value',
      'escape quotes and newlines for json',
    ],
    featured: false,
    popular: false,
    load: () => import('./encoding'),
  },
  {
    id: 'text-base64-encoder',
    name: 'Base64 Text Encoder',
    slug: 'text-base64-encoder',
    description:
      'Encode text to Base64 or decode Base64 back to text, with full Unicode support and optional URL-safe output.',
    categoryId: 'text',
    icon: 'Binary',
    keywords: ['base64', 'encode', 'decode', 'unicode', 'url safe'],
    tags: ['text', 'encoding', 'base64'],
    aliases: [
      'encode this text as base64',
      'decode a base64 string',
      'base64 encode text with emoji',
      'turn base64 back into readable text',
    ],
    featured: false,
    popular: false,
    load: () => import('./encoding'),
  },
  {
    id: 'text-random-line-picker',
    name: 'Random Line Picker',
    slug: 'text-random-line-picker',
    description:
      'Pick random lines from a block of text, choosing how many to take and whether the same line may repeat.',
    categoryId: 'text',
    icon: 'List',
    keywords: ['random', 'pick', 'shuffle', 'lines', 'selection'],
    tags: ['text', 'random', 'lines'],
    aliases: [
      'pick random lines from this list',
      'choose a random entry for me',
      'draw a random line from my text',
      'randomly select from a list',
    ],
    featured: false,
    popular: false,
    load: () => import('./line-picker'),
  },
  {
    id: 'text-character-code-lookup',
    name: 'Character Code Lookup',
    slug: 'text-character-code-lookup',
    description:
      'Look up the code point, hex, decimal and binary value of any character, and reverse a code point back to its character.',
    categoryId: 'text',
    icon: 'Hash',
    keywords: ['unicode', 'code point', 'ascii', 'hex', 'binary', 'ordinal'],
    tags: ['text', 'encoding', 'characters'],
    aliases: [
      'what is the unicode value of this character',
      'convert a character to hex',
      'look up a code point',
      'ascii value of a letter',
    ],
    featured: false,
    popular: false,
    load: () => import('./character-code'),
  },
  {
    id: 'text-line-wrapper',
    name: 'Line Wrapper',
    slug: 'text-line-wrapper',
    description:
      'Hard-wrap text at a fixed column width, keeping the line breaks you already have or re-flowing the whole thing.',
    categoryId: 'text',
    icon: 'AlignLeft',
    keywords: ['word wrap', 'line width', 'columns', 're-wrap', 'hard wrap'],
    tags: ['text', 'formatting', 'lines'],
    aliases: [
      'wrap this text at 80 columns',
      're-wrap my paragraphs',
      'break text into fixed width lines',
      'hard wrap text to a column width',
    ],
    featured: false,
    popular: false,
    load: () => import('./line-wrapper'),
  },
  {
    id: 'text-anagram-finder',
    name: 'Anagram Finder',
    slug: 'text-anagram-finder',
    description:
      'Find groups of words in a text that are anagrams of each other, and check whether two phrases use the same letters.',
    categoryId: 'text',
    icon: 'Sigma',
    keywords: ['anagram', 'word groups', 'letter multiset', 'word game'],
    tags: ['text', 'analysis', 'words'],
    aliases: [
      'find anagrams in this text',
      'are these two phrases anagrams',
      'group words that share the same letters',
      'solve this anagram',
    ],
    featured: false,
    popular: false,
    load: () => import('./anagram'),
  },
  {
    id: 'text-letter-frequency',
    name: 'Letter Frequency Counter',
    slug: 'text-letter-frequency',
    description:
      'Count how often each letter A to Z appears in a text and see each letter as a percentage of the total.',
    categoryId: 'text',
    icon: 'BarChart3',
    keywords: ['letter frequency', 'character count', 'histogram', 'percentage', 'alphabet'],
    tags: ['text', 'analysis', 'statistics'],
    aliases: [
      'count how often each letter appears',
      'letter frequency chart for this text',
      'what is the most common letter',
      'percentage of each letter a to z',
    ],
    featured: false,
    popular: false,
    load: () => import('./letter-frequency'),
  },
])
