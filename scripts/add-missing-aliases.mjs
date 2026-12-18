/**
 * One-off maintenance script: add search aliases to registry entries that are
 * missing them.
 *
 * Aliases are the natural phrases a real user types, and the search engine
 * relies on them — without one, a tool can be impossible to find by intent.
 */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const TARGET = path.resolve('src/tools/text/index.ts')

const ALIASES = {
  'sentence-case-converter': ['sentence case', 'capitalise first letter of each sentence'],
  'pascal-case-converter': ['pascal case', 'pascalcase'],
  'kebab-case-converter': ['kebab case', 'dash separated slug'],
  'snake-case-converter': ['snake case', 'underscore separated'],
  'constant-case-converter': ['constant case', 'screaming snake case'],
  'alternating-case-converter': ['alternating case', 'aLtErNaTiNg'],
  'sort-lines': ['sort lines alphabetically', 'order my lines'],
  'sort-words': ['sort words alphabetically', 'order words in a list'],
  'reverse-lines': ['reverse the order of lines', 'flip line order'],
  'remove-empty-lines': ['strip blank lines', 'remove blank lines from text'],
  'trim-lines': ['trim whitespace from each line', 'remove trailing spaces'],
  'number-lines': ['add line numbers', 'number each line'],
  'text-repeater': ['repeat text many times', 'duplicate a line'],
  'reverse-text': ['write my text backwards', 'reverse a string'],
  'reverse-words': ['reverse word order', 'flip the order of words'],
  'remove-extra-spaces': ['collapse multiple spaces', 'remove double spaces'],
  'strip-markdown': ['remove markdown formatting', 'convert markdown to plain text'],
  'text-wrapper': ['wrap text at a width', 'hard wrap my text'],
  'acronym-generator': ['make an acronym', 'acronym from a phrase'],
  'initialism-generator': ['make an initialism', 'initialism from words'],
  'binary-to-text': ['decode binary', 'binary to ascii'],
  'text-to-hex': ['text to hex', 'encode text as hexadecimal'],
  'hex-to-text': ['decode hex', 'hex to ascii'],
  'ordinal-number': ['turn a number into an ordinal', '1st 2nd 3rd'],
  'markdown-to-plain-text': ['markdown to plain text', 'strip markdown syntax'],
}

let source = await readFile(TARGET, 'utf8')
let changed = 0

for (const [id, aliases] of Object.entries(ALIASES)) {
  const pattern = new RegExp(
    `(id: '${id}',[\\s\\S]*?)(\\n(\\s*)tags: \\[[^\\]]*\\],)`,
    'm',
  )
  const match = source.match(pattern)
  if (!match) {
    console.warn(`skipped ${id}: no tags line found`)
    continue
  }
  if (new RegExp(`id: '${id}',[\\s\\S]*?aliases:`).test(source.slice(0, source.indexOf(match[0]) + match[0].length))) {
    continue
  }
  const indent = match[3] ?? '    '
  const list = aliases.map((alias) => `'${alias.replace(/'/g, "\\'")}'`).join(', ')
  source = source.replace(pattern, `$1$2\n${indent}aliases: [${list}],`)
  changed += 1
}

await writeFile(TARGET, source, 'utf8')
console.log(`added aliases to ${changed} entries`)
