import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput, ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import type { ToolComponentProps } from '@/types/tool'
import { splitWords, stripHtml, stripMarkdown, toSlug } from '@/utils/text'

const LOREM_WORDS = [
  'lorem','ipsum','dolor','sit','amet','consectetur','adipiscing','elit','sed','do','eiusmod',
  'tempor','incididunt','ut','labore','et','dolore','magna','aliqua','enim','ad','minim','veniam',
  'quis','nostrud','exercitation','ullamco','laboris','nisi','aliquip','ex','ea','commodo','consequat',
  'duis','aute','irure','in','reprehenderit','voluptate','velit','esse','cillum','dolore','eu','fugiat',
  'nulla','pariatur','excepteur','sint','occaecat','cupidatat','non','proident','sunt','culpa','qui',
  'officia','deserunt','mollit','anim','id','est','laborum','seer','us','open','kit','tool','browser',
]

const LOREM_SENTENCE_WORDS = 12

function loremParagraphs(paragraphs: number, sentences: number, startWithLorem: boolean): string {
  const out: string[] = []
  for (let p = 0; p < paragraphs; p++) {
    const sentencesOut: string[] = []
    for (let s = 0; s < sentences; s++) {
      const count = LOREM_SENTENCE_WORDS + Math.floor(Math.random() * 6)
      const words: string[] = []
      for (let w = 0; w < count; w++) {
        const word = LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)]
        words.push(w === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word)
      }
      sentencesOut.push(`${words.join(' ')}.`)
    }
    let paragraph = sentencesOut.join(' ')
    if (p === 0 && !startWithLorem) {
      paragraph = paragraph.replace(/^Lorem/, 'Lorem')
    }
    out.push(paragraph)
  }
  return out.join('\n\n')
}

/**
 * Text transformation tools: slug, repeat, reverse, clean, find & replace,
 * lorem ipsum, wrapping and acronym generation.
 */
export default function TransformTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [secondary, setSecondary] = useState('')
  const [count, setCount] = useState(3)
  const [replaceWith, setReplaceWith] = useState('')
  const [useRegex, setUseRegex] = useState(false)
  const [caseSensitive, setCaseSensitive] = useState(true)
  const [paragraphs, setParagraphs] = useState(3)
  const [sentences, setSentences] = useState(4)
  const [width, setWidth] = useState(70)

  const output = useMemo(() => {
    switch (tool.id) {
      case 'slug-generator':
        return toSlug(text)

      case 'text-repeater': {
        if (text.trim() === '') return ''
        const sep = secondary === '\\n' ? '\n' : secondary
        return Array.from({ length: Math.max(1, count) }, () => text).join(sep)
      }

      case 'reverse-text':
        return [...text].reverse().join('')

      case 'reverse-words':
        return splitWords(text).reverse().join(' ')

      case 'text-cleaner': {
        return text
          .replace(/\r\n/g, '\n')
          .replace(/[ \t]+/g, ' ')
          .replace(/ *\n */g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .split('\n')
          .map((line) => line.trim())
          .join('\n')
          .trim()
      }

      case 'remove-extra-spaces':
        return text.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim()

      case 'remove-line-breaks':
        return text.replace(/\r\n|\r|\n/g, ' ').replace(/\s{2,}/g, ' ').trim()

      case 'strip-html-tags':
        return stripHtml(text)

      case 'strip-markdown':
        return stripMarkdown(text)

      case 'find-and-replace': {
        if (text === '') return ''
        const needle = secondary
        if (needle === '') return text
        try {
          if (useRegex) {
            const re = new RegExp(needle, caseSensitive ? 'g' : 'gi')
            return text.replace(re, replaceWith)
          }
          if (caseSensitive) {
            return text.split(needle).join(replaceWith)
          }
          const re = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
          return text.replace(re, replaceWith)
        } catch {
          return text
        }
      }

      case 'lorem-ipsum-generator':
        return loremParagraphs(paragraphs, sentences, true)

      case 'text-wrapper': {
        const w = Math.max(1, width)
        return text
          .split(/\n/)
          .map((line) => {
            const words = line.split(/\s+/).filter(Boolean)
            if (words.length === 0) return ''
            const rows: string[] = []
            let current = ''
            for (const word of words) {
              if (current === '') current = word
              else if (current.length + 1 + word.length <= w) current += ' ' + word
              else {
                rows.push(current)
                current = word
              }
            }
            if (current) rows.push(current)
            return rows.join('\n')
          })
          .join('\n')
      }

      case 'acronym-generator': {
        const words = splitWords(text).filter((w) => w.length > 0)
        if (words.length === 0) return ''
        return words.map((w) => w[0].toUpperCase()).join('')
      }

      case 'initialism-generator': {
        const words = splitWords(text)
        const significant = words.filter((w) => !STOP_WORDS.has(w.toLowerCase()))
        return significant.map((w) => w[0].toUpperCase()).join('')
      }

      default:
        return text
    }
  }, [tool.id, text, secondary, count, replaceWith, useRegex, caseSensitive, paragraphs, sentences, width])

  const needsSecondary =
    tool.id === 'find-and-replace' || tool.id === 'text-repeater'

  return (
    <ToolShell
      inputTitle="Input"
      outputTitle="Result"
      input={
        <>
          <ToolTextArea
            value={text}
            onChange={setText}
            placeholder="Type or paste your text…"
            rows={10}
          />

          {needsSecondary && (
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolInput
                label={tool.id === 'find-and-replace' ? 'Find' : 'Separator (use \\n for newline)'}
                value={secondary}
                onChange={setSecondary}
                placeholder={tool.id === 'find-and-replace' ? 'Text to find' : '\\n'}
              />
              {tool.id === 'find-and-replace' && (
                <ToolInput
                  label="Replace with"
                  value={replaceWith}
                  onChange={setReplaceWith}
                  placeholder="Replacement text"
                />
              )}
            </div>
          )}

          {tool.id === 'find-and-replace' && (
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={useRegex}
                  onChange={(e) => setUseRegex(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Regular expression
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={caseSensitive}
                  onChange={(e) => setCaseSensitive(e.target.checked)}
                  className="h-4 w-4 accent-ink"
                />
                Case sensitive
              </label>
            </div>
          )}

          {tool.id === 'text-repeater' && (
            <div>
              <label className="label" htmlFor="repeat-count">
                How many times
              </label>
              <input
                id="repeat-count"
                type="number"
                min={1}
                max={10000}
                className="input"
                value={count}
                onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>
          )}

          {tool.id === 'lorem-ipsum-generator' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="lorem-paragraphs">
                  Paragraphs
                </label>
                <input
                  id="lorem-paragraphs"
                  type="number"
                  min={1}
                  max={50}
                  className="input"
                  value={paragraphs}
                  onChange={(e) => setParagraphs(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
              <div>
                <label className="label" htmlFor="lorem-sentences">
                  Sentences per paragraph
                </label>
                <input
                  id="lorem-sentences"
                  type="number"
                  min={1}
                  max={30}
                  className="input"
                  value={sentences}
                  onChange={(e) => setSentences(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            </div>
          )}

          {tool.id === 'text-wrapper' && (
            <div>
              <label className="label" htmlFor="wrap-width">
                Line width ({width} characters)
              </label>
              <input
                id="wrap-width"
                type="range"
                min={20}
                max={160}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}

          <Button variant="primary" onClick={() => setText('')}>
            Clear
          </Button>
        </>
      }
      output={
        <ToolOutput
          value={output}
          downloadName="result.txt"
          emptyMessage="Result appears here."
        />
      }
    />
  )
}

const STOP_WORDS = new Set([
  'a','an','and','are','as','at','be','but','by','for','if','in','into','is','it','no','not','of','on','or','such','that','the','their','then','there','these','they','this','to','was','will','with',
])
