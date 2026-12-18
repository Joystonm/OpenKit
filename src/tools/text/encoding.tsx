import { useMemo, useState } from 'react'
import { ToolShell } from '@/components/tools/ToolShell'
import { ToolTextArea, ToolOutput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'

const MORSE: Record<string, string> = {
  a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....',
  i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.',
  q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-',
  y: '-.--', z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--',
  '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.',
  '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.',
  '$': '...-..-', '@': '.--.-.',
}

const MORSE_REVERSE: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE).map(([char, code]) => [code, char]),
)

/**
 * Binary, hexadecimal and Morse code conversions. Each direction is its own
 * catalogue entry so search can find "text to binary" and "binary to text"
 * independently.
 */
export default function EncodingTool({ tool }: ToolComponentProps) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const { output, error: outputError } = useMemo(() => {
    try {
      switch (tool.id) {
        case 'text-to-binary': {
          if (text === '') return { output: '', error: null }
          const encoded = [...text]
            .map((char) => {
              const code = char.codePointAt(0) ?? 0
              if (code > 0xff) {
                throw new Error(
                  `Character "${char}" is outside the 8-bit range. Use UTF-8 → Base64 for full Unicode support.`,
                )
              }
              return code.toString(2).padStart(8, '0')
            })
            .join(' ')
          return { output: encoded, error: null }
        }

        case 'binary-to-text': {
          if (text.trim() === '') return { output: '', error: null }
          const bytes = text
            .replace(/[^01]/g, '')
            .match(/.{1,8}/g)
          if (!bytes) return { output: '', error: null }
          const invalid = bytes.find((b) => b.length < 8)
          if (invalid) {
            return {
              output: '',
              error: 'The binary input does not split into whole 8-bit bytes.',
            }
          }
          const decoded = bytes.map((b) => String.fromCharCode(parseInt(b, 2))).join('')
          return { output: decoded, error: null }
        }

        case 'text-to-hex': {
          if (text === '') return { output: '', error: null }
          const encoded = [...new TextEncoder().encode(text)]
            .map((b) => b.toString(16).padStart(2, '0'))
            .join(' ')
          return { output: encoded, error: null }
        }

        case 'hex-to-text': {
          if (text.trim() === '') return { output: '', error: null }
          const hex = text.replace(/0x/gi, '').replace(/[^0-9a-f]/gi, '')
          if (hex.length % 2 !== 0) {
            return { output: '', error: 'Hex input must contain an even number of characters.' }
          }
          const bytes = new Uint8Array(hex.length / 2)
          for (let i = 0; i < bytes.length; i++) {
            bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
          }
          return { output: new TextDecoder().decode(bytes), error: null }
        }

        case 'morse-code-translator': {
          if (text.trim() === '') return { output: '', error: null }
          const normalised = text.trim().toLowerCase()
          const looksLikeMorse = /^[.\-\s/]+$/.test(normalised) && /[.\-]/.test(normalised)
          if (looksLikeMorse) {
            // Decode: words separated by " / ", letters by spaces.
            const decoded = normalised
              .split(' / ')
              .map((word) =>
                word
                  .split(/\s+/)
                  .filter(Boolean)
                  .map((code) => MORSE_REVERSE[code] ?? '�')
                  .join(''),
              )
              .join(' ')
            return { output: decoded, error: null }
          }
          const encoded = [...text.toLowerCase()]
            .map((char) => {
              if (char === ' ') return ' / '
              if (char === '\n') return '\n'
              const code = MORSE[char]
              return code ? ` ${code} ` : '�'
            })
            .join('')
            .replace(/ {3,}/g, '  ')
            .trim()
          return { output: encoded, error: null }
        }

        default:
          return { output: '', error: null }
      }
    } catch (err) {
      return { output: '', error: err instanceof Error ? err.message : 'Conversion failed.' }
    }
  }, [tool.id, text])

  const errorMessage = error ?? outputError

  return (
    <ToolShell
      inputTitle="Input"
      outputTitle="Result"
      input={
        <>
          <ToolTextArea
            value={text}
            onChange={(v) => {
              setText(v)
              setError(null)
            }}
            placeholder={
              tool.id === 'morse-code-translator'
                ? 'Type plain text to encode, or paste Morse code to decode…'
                : 'Type or paste your input…'
            }
            rows={10}
          />
          {tool.id === 'morse-code-translator' && (
            <p className="hint">
              Encoding and decoding are automatic: plain text is encoded, and input that already
              looks like Morse is decoded.
            </p>
          )}
          <Button variant="primary" onClick={() => setText('')}>
            Clear
          </Button>
        </>
      }
      output={
        <>
          {errorMessage && <ErrorState message={errorMessage} />}
          <ToolOutput
            value={output}
            downloadName="encoded.txt"
            emptyMessage="Converted value appears here."
          />
        </>
      }
    />
  )
}
