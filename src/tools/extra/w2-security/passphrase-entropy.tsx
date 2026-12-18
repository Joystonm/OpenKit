import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import type { EntropyModel } from './core'
import { estimatePassphraseEntropy } from './core'
import { LocalOnlyNotice, Notice, SelectField, TextAreaField } from './ui'

const MODEL_OPTIONS: { value: EntropyModel; label: string }[] = [
  { value: 'wordlist', label: 'Words drawn from a dictionary' },
  { value: 'characters', label: 'Characters drawn from an alphabet' },
]

const DICTIONARY_OPTIONS = [
  { value: '2048', label: '2,048 words (small list)' },
  { value: '7776', label: '7,776 words (EFF short list)' },
  { value: '129972', label: '129,972 words (large list)' },
]

const CHARSET_OPTIONS = [
  { value: '26', label: '26 letters (a-z)' },
  { value: '36', label: '36 letters and digits' },
  { value: '62', label: '62 letters and digits (both cases)' },
  { value: '94', label: '94 printable ASCII symbols' },
]

const TARGET_OPTIONS = [
  { value: '60', label: '60 bits' },
  { value: '80', label: '80 bits' },
  { value: '100', label: '100 bits' },
  { value: '128', label: '128 bits' },
]

/**
 * Estimate how much randomness a passphrase carries.
 *
 * The estimate depends on how the passphrase was actually built, so the tool
 * asks rather than guessing, and it shows both models side by side.
 */
export default function PassphraseEntropyTool({ tool }: ToolComponentProps) {
  void tool
  const [text, setText] = useState('')
  const [model, setModel] = useState<EntropyModel>('wordlist')
  const [dictionarySize, setDictionarySize] = useState('7776')
  const [charsetSize, setCharsetSize] = useState('94')
  const [targetBits, setTargetBits] = useState('80')

  const result = useMemo(
    () =>
      estimatePassphraseEntropy({
        text,
        charsetSize: Number.parseInt(charsetSize, 10),
        dictionarySize: Number.parseInt(dictionarySize, 10),
        targetBits: Number.parseInt(targetBits, 10),
        model,
      }),
    [text, charsetSize, dictionarySize, targetBits, model],
  )

  const reset = () => {
    setText('')
    setModel('wordlist')
    setDictionarySize('7776')
    setCharsetSize('94')
    setTargetBits('80')
  }

  const wordsToTarget = result.wordsNeededForTarget
  const charsToTarget = result.charactersNeededForTarget

  return (
    <ToolShell
      inputTitle="Passphrase"
      outputTitle="Entropy estimate"
      inputAccent="mint"
      outputAccent="yellow"
      input={
        <>
          <TextAreaField
            label="Passphrase"
            htmlFor="sec-entropy-passphrase"
            value={text}
            onChange={setText}
            rows={5}
            placeholder="correct horse battery staple"
            hint="The passphrase stays in this tab and is never stored or sent anywhere."
          />

          <SelectField
            label="How was it built?"
            htmlFor="sec-entropy-model"
            value={model}
            onChange={setModel}
            options={MODEL_OPTIONS}
            hint="The estimate depends on this — pick the one that describes the passphrase."
          />

          <SelectField
            label="Dictionary size"
            htmlFor="sec-entropy-dictionary"
            value={dictionarySize}
            onChange={setDictionarySize}
            options={DICTIONARY_OPTIONS}
            hint="How many words the list the words came from contains."
          />

          <SelectField
            label="Character set"
            htmlFor="sec-entropy-charset"
            value={charsetSize}
            onChange={setCharsetSize}
            options={CHARSET_OPTIONS}
            hint="How many different characters each position could have been."
          />

          <SelectField
            label="Target strength"
            htmlFor="sec-entropy-target"
            value={targetBits}
            onChange={setTargetBits}
            options={TARGET_OPTIONS}
            hint="The bar you are trying to reach."
          />

          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={reset}>
              Reset
            </Button>
          </div>

          <LocalOnlyNotice>
            The estimate is arithmetic on the characters you typed — no password list is consulted
            and nothing is sent anywhere.
          </LocalOnlyNotice>
        </>
      }
      output={
        <div aria-live="polite">
          {!text.trim() ? (
            <EmptyState
              title="Nothing to estimate yet"
              description="Type a passphrase on the left and the estimate appears here."
            />
          ) : (
            <>
              <StatRow>
                <StatBox
                  label="Estimate"
                  value={`${result.estimateBits.toFixed(1)}`}
                  hint="bits"
                  tone="yellow"
                />
                <StatBox
                  label="Model"
                  value={model === 'wordlist' ? 'Word list' : 'Characters'}
                  tone="blue"
                />
                <StatBox label="Words" value={result.wordCount} tone="mint" />
                <StatBox
                  label="Characters"
                  value={result.characterCount}
                  hint="spaces excluded"
                />
              </StatRow>

              <StatRow>
                <StatBox
                  label="Per word"
                  value={`${result.bitsPerWord.toFixed(2)}`}
                  hint="bits"
                  tone="blue"
                />
                <StatBox
                  label="Per character"
                  value={`${result.bitsPerCharacter.toFixed(2)}`}
                  hint="bits"
                  tone="mint"
                />
                <StatBox
                  label="Word-list total"
                  value={`${result.wordListBits.toFixed(1)}`}
                  hint="bits"
                />
                <StatBox
                  label="Character total"
                  value={`${result.characterBits.toFixed(1)}`}
                  hint="bits"
                />
              </StatRow>

              <Notice tone="yellow">
                <strong className="font-display font-bold">To reach {targetBits} bits:</strong>{' '}
                {wordsToTarget} random words from a{' '}
                {Number.parseInt(dictionarySize, 10).toLocaleString('en-GB')}-word list, or{' '}
                {charsToTarget} random characters from a {charsetSize}-symbol alphabet.
              </Notice>

              <Notice tone="blue">
                The two totals are two different assumptions about the same passphrase — they are not
                competing answers. The word-list figure counts{' '}
                {result.wordCount} × {result.bitsPerWord.toFixed(2)} bits and is the right one when
                every word was drawn independently from the list. The character figure counts{' '}
                {result.characterCount} × {result.bitsPerCharacter.toFixed(2)} bits and is the right
                one when every character was drawn uniformly at random. A passphrase a human
                actually chose scores far lower than either, because people reuse words and
                patterns.
              </Notice>

              <Notice tone="coral">
                This is a model, not a measurement. It cannot tell you whether the passphrase was
                really generated at random, and it does not check the passphrase against any
                breached-password list. If a passphrase matters, generate it from random words and
                treat the estimate as accurate; if a human picked it, assume fewer bits than this
                says.
              </Notice>
            </>
          )}
        </div>
      }
    />
  )
}
