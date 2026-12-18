import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { unparse } from 'papaparse'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import type { ToolComponentProps } from '@/types/tool'
import {
  CheckRow,
  MethodNote,
  NumberInput,
  TextAreaInput,
  clamp,
  contentWordList,
  lineList,
  scoreTerms,
  sentenceList,
} from './shared'

/* ------------------------------------------------------------------ */
/* Tool 4 — Summary Generator (extractive)                             */
/* ------------------------------------------------------------------ */

interface ScoredSentence {
  text: string
  index: number
  score: number
}

/**
 * Score every sentence by the frequency of the keywords it contains,
 * normalised for length, with a bonus for sentences near the start and end
 * of the passage (where summary-worthy statements usually sit).
 */
function scoreSentences(text: string): ScoredSentence[] {
  const sentences = sentenceList(text)
  const frequency = new Map<string, number>()
  for (const word of contentWordList(text)) {
    frequency.set(word, (frequency.get(word) ?? 0) + 1)
  }

  const total = sentences.length
  return sentences.map((sentence, index) => {
    const words = contentWordList(sentence)
    const raw = words.reduce((sum, word) => sum + (frequency.get(word) ?? 0), 0)
    const normalised = words.length > 0 ? raw / Math.sqrt(words.length) : 0
    const relative = total > 1 ? index / (total - 1) : 0
    const positionWeight = 1.5 - 0.7 * relative + (total > 2 && index === total - 1 ? 0.3 : 0)
    return { text: sentence, index, score: normalised * positionWeight }
  })
}

function SummaryTool() {
  const [text, setText] = useState('')
  const [count, setCount] = useState(3)
  const [leadBias, setLeadBias] = useState(true)

  const result = useMemo(() => {
    const scored = scoreSentences(text)
    if (scored.length === 0) {
      return { picked: [] as ScoredSentence[], totalSentences: 0, originalWords: 0, summaryWords: 0 }
    }

    const withoutBias = leadBias
      ? scored
      : scored.map((item) => ({ ...item, score: item.score / (1.5 - 0.7 * (scored.length > 1 ? item.index / (scored.length - 1) : 0)) }))

    const wanted = clamp(count, 1, Math.max(1, scored.length))
    const picked = [...withoutBias]
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .slice(0, wanted)
      .sort((a, b) => a.index - b.index)

    return {
      picked,
      totalSentences: scored.length,
      originalWords: contentWordList(text).length,
      summaryWords: picked.reduce((sum, item) => sum + contentWordList(item.text).length, 0),
    }
  }, [text, count, leadBias])

  const summary = result.picked.map((item) => item.text).join(' ')

  return (
    <ToolShell
      inputTitle="Passage"
      outputTitle="Summary"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextAreaInput
            label="Text to summarise"
            htmlFor="sum-text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste the article, report or transcript you want to condense…"
          />
          <NumberInput
            label="Sentences to keep"
            htmlFor="sum-count"
            value={count}
            onChange={(value) => setCount(clamp(Math.round(value) || 1, 1, 20))}
            min={1}
            max={20}
          />
          <CheckRow
            label="Favour sentences from the start and end"
            htmlFor="sum-lead"
            checked={leadBias}
            onChange={setLeadBias}
            hint="Off means every sentence is scored on keyword frequency alone."
          />
          <Button
            variant="primary"
            onClick={() => {
              setText('')
              setCount(3)
              setLeadBias(true)
            }}
            icon={<RotateCcw className="h-4 w-4" aria-hidden />}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Sentences in" value={result.totalSentences} tone="yellow" />
            <StatBox label="Sentences kept" value={result.picked.length} tone="blue" />
            <StatBox label="Words in" value={result.originalWords} tone="coral" />
            <StatBox
              label="Words kept"
              value={result.summaryWords}
              tone="mint"
              hint={
                result.originalWords > 0
                  ? `${Math.round((result.summaryWords / result.originalWords) * 100)}% of the original`
                  : undefined
              }
            />
          </StatRow>
          <MethodNote>
            This is an extractive summariser: it picks the most representative sentences from your
            text and returns them word-for-word, in their original order. It does not rewrite or
            paraphrase anything.
          </MethodNote>
          <div aria-live="polite" className="min-w-0">
            {summary ? (
              <>
                <pre className="output-area whitespace-pre-wrap break-words">{summary}</pre>
                <ol className="mt-3 flex flex-col gap-2">
                  {result.picked.map((item) => (
                    <li key={`${item.index}-${item.text.slice(0, 12)}`} className="border-2 border-ink bg-card px-3 py-2">
                      <p className="font-mono text-[10px] uppercase tracking-wide text-ink-400">
                        Sentence {item.index + 1} · score {item.score.toFixed(2)}
                      </p>
                      <p className="mt-1 break-words text-sm">{item.text}</p>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="text-sm text-ink-400">Paste some text to see the summary.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={summary} label="Copy summary" size="sm" />
            <DownloadButton value={summary} filename="summary.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 5 — Keyword Extractor                                           */
/* ------------------------------------------------------------------ */

function KeywordTool() {
  const [text, setText] = useState('')
  const [limit, setLimit] = useState(15)
  const [includeBigrams, setIncludeBigrams] = useState(false)

  const keywords = useMemo(() => scoreTerms(text, { bigrams: includeBigrams }), [text, includeBigrams])
  const top = keywords.slice(0, clamp(limit, 1, 100))
  const maxScore = top[0]?.score ?? 0
  const totalWords = contentWordList(text).length

  const listText = useMemo(
    () => top.map((item) => `${item.term}\t${item.count}\t${item.score.toFixed(3)}`).join('\n'),
    [top],
  )

  return (
    <ToolShell
      inputTitle="Text"
      outputTitle="Keywords"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextAreaInput
            label="Text to analyse"
            htmlFor="kw-text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste a blog post, a report or any body of copy…"
          />
          <NumberInput
            label="How many keywords"
            htmlFor="kw-limit"
            value={limit}
            onChange={(value) => setLimit(clamp(Math.round(value) || 1, 1, 100))}
            min={1}
            max={100}
          />
          <CheckRow
            label="Also score two-word phrases"
            htmlFor="kw-bigrams"
            checked={includeBigrams}
            onChange={setIncludeBigrams}
            hint="Phrases score separately from single words."
          />
          <Button
            variant="primary"
            onClick={() => {
              setText('')
              setLimit(15)
              setIncludeBigrams(false)
            }}
            icon={<RotateCcw className="h-4 w-4" aria-hidden />}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Unique terms" value={keywords.length} tone="yellow" />
            <StatBox label="Shown" value={top.length} tone="blue" />
            <StatBox label="Words analysed" value={totalWords} tone="coral" />
            <StatBox label="Top score" value={maxScore.toFixed(2)} tone="mint" />
          </StatRow>
          <MethodNote>
            Terms are scored with frequency weighted by sentence spread: a word that turns up in
            every sentence says less than one that appears in only a few. Common English stop words are
            removed automatically.
          </MethodNote>
          <div aria-live="polite" className="min-w-0">
            {top.length === 0 ? (
              <p className="text-sm text-ink-400">Add some text to score its keywords.</p>
            ) : (
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-ink text-left">
                    <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Term</th>
                    <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Count</th>
                    <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Sentences</th>
                    <th className="py-1.5 font-display text-xs uppercase tracking-wide">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {top.map((item) => (
                    <tr key={item.term} className="border-b border-ink-200">
                      <td className="py-1 pr-3 font-mono break-all">{item.term}</td>
                      <td className="py-1 pr-3 font-display font-bold">{item.count}</td>
                      <td className="py-1 pr-3">{item.sentenceCount}</td>
                      <td className="py-1">
                        <div className="flex items-center gap-2">
                          <div
                            className="h-2 min-w-[2px] bg-accent-blue"
                            style={{ width: `${Math.max(2, maxScore > 0 ? (item.score / maxScore) * 100 : 0)}%` }}
                          />
                          <span className="font-mono text-xs">{item.score.toFixed(2)}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={top.map((item) => item.term).join('\n')} label="Copy terms" size="sm" />
            <CopyButton value={listText} label="Copy as TSV" size="sm" />
            <DownloadButton value={listText} filename="keywords.tsv" label="Download .tsv" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 7 — Tone Detector                                              */
/* ------------------------------------------------------------------ */

const CONFIDENT_TERMS = [
  'certainly', 'definitely', 'confident', 'confidently', 'guaranteed', 'guarantee', 'proven',
  'clearly', 'undeniably', 'assured', 'always', 'will', 'must', 'without fail', 'no doubt',
  'certain', 'indeed', 'absolutely', 'conclusively', 'firmly',
]

const HEDGED_TERMS = [
  'maybe', 'perhaps', 'might', 'could', 'possibly', 'probably', 'seems', 'appears', 'suggest',
  'somewhat', 'sort of', 'kind of', 'i think', 'i believe', 'not sure', 'unclear', 'roughly',
  'approximately', 'generally', 'usually', 'often', 'may', 'tend to', 'arguably', 'presumably',
  'fairly', 'rather', 'potentially', 'apparently', 'in theory',
]

const FORMAL_TERMS = [
  'therefore', 'furthermore', 'moreover', 'hereby', 'kindly', 'please find', 'regarding',
  'concerning', 'accordingly', 'thus', 'hence', 'notwithstanding', 'shall', 'dear', 'sincerely',
  'respectfully', 'pursuant', 'commence', 'endeavour', 'whilst', 'aforementioned', 'namely',
  'in addition', 'consequently', 'nevertheless', 'hereafter', 'our organisation', 'at your earliest',
]

const CASUAL_TERMS = [
  'hey', 'hi', 'thanks', 'cool', 'awesome', 'gonna', 'wanna', 'yeah', 'yep', 'nope', 'lol',
  'btw', 'fyi', 'imo', 'tbh', 'kinda', 'stuff', 'guys', 'buddy', 'cheers', 'mate', 'pretty much',
  'super', 'no worries', 'hang on', 'whatever',
]

const POSITIVE_TERMS = [
  'love', 'great', 'excellent', 'amazing', 'best', 'good', 'success', 'successful', 'happy',
  'glad', 'helpful', 'easy', 'reliable', 'improve', 'improved', 'improvement', 'benefit',
  'benefits', 'gain', 'advantage', 'effective', 'perfect', 'fantastic', 'brilliant', 'pleased',
  'enjoy', 'worth', 'smooth', 'fast', 'clear', 'strong', 'safe', 'delightful', 'excellent',
]

const NEGATIVE_TERMS = [
  'bad', 'worst', 'terrible', 'awful', 'hate', 'failed', 'fail', 'failure', 'problem',
  'problems', 'issue', 'issues', 'bug', 'bugs', 'broken', 'slow', 'expensive', 'disappointing',
  'frustrating', 'worry', 'worried', 'risk', 'risky', 'difficult', 'hard', 'confusing',
  'unreliable', 'complaint', 'delay', 'delayed', 'error', 'errors', 'crash', 'unhappy',
  'difficult', 'clunky', 'limited', 'missing',
]

interface Signal {
  term: string
  group: 'confidence' | 'formality' | 'sentiment'
  direction: 'positive' | 'negative'
}

function countTerms(text: string, terms: string[]): { hits: number; matched: string[] } {
  const lower = text.toLowerCase()
  let hits = 0
  const matched: string[] = []
  for (const term of terms) {
    if (term.includes(' ')) {
      const occurrences = lower.split(term).length - 1
      if (occurrences > 0) {
        hits += occurrences
        matched.push(term)
      }
      continue
    }
    const pattern = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g')
    const occurrences = lower.match(pattern)?.length ?? 0
    if (occurrences > 0) {
      hits += occurrences
      matched.push(term)
    }
  }
  return { hits, matched }
}

function toneBucket(positive: number, negative: number): { label: string; percentage: number } {
  const total = positive + negative
  if (total === 0) return { label: 'Neutral', percentage: 50 }
  const percentage = Math.round((positive / total) * 100)
  if (percentage >= 65) return { label: 'Confident', percentage }
  if (percentage <= 35) return { label: 'Uncertain', percentage }
  return { label: 'Neutral', percentage }
}

function ToneTool() {
  const [text, setText] = useState('')

  const analysis = useMemo(() => {
    const confident = countTerms(text, CONFIDENT_TERMS)
    const hedged = countTerms(text, HEDGED_TERMS)
    const formal = countTerms(text, FORMAL_TERMS)
    const casual = countTerms(text, CASUAL_TERMS)
    const positive = countTerms(text, POSITIVE_TERMS)
    const negative = countTerms(text, NEGATIVE_TERMS)

    const signals: Signal[] = []
    for (const term of confident.matched) signals.push({ term, group: 'confidence', direction: 'positive' })
    for (const term of hedged.matched) signals.push({ term, group: 'confidence', direction: 'negative' })
    for (const term of formal.matched) signals.push({ term, group: 'formality', direction: 'positive' })
    for (const term of casual.matched) signals.push({ term, group: 'formality', direction: 'negative' })
    for (const term of positive.matched) signals.push({ term, group: 'sentiment', direction: 'positive' })
    for (const term of negative.matched) signals.push({ term, group: 'sentiment', direction: 'negative' })

    return {
      confidence: toneBucket(confident.hits, hedged.hits),
      formality: toneBucket(formal.hits, casual.hits),
      sentiment: toneBucket(positive.hits, negative.hits),
      signals,
      totals: {
        confident: confident.hits,
        hedged: hedged.hits,
        formal: formal.hits,
        casual: casual.hits,
        positive: positive.hits,
        negative: negative.hits,
      },
    }
  }, [text])

  const report = useMemo(
    () =>
      [
        `Confidence: ${analysis.confidence.label} (${analysis.confidence.percentage}% confident markers, ${analysis.totals.confident} vs ${analysis.totals.hedged} hedges)`,
        `Formality: ${analysis.formality.label} (${analysis.formality.percentage}% formal markers, ${analysis.totals.formal} vs ${analysis.totals.casual} casual)`,
        `Sentiment: ${analysis.sentiment.label} (${analysis.sentiment.percentage}% positive, ${analysis.totals.positive} vs ${analysis.totals.negative} negative)`,
        '',
        'Signals matched:',
        ...analysis.signals.map(
          (signal) => `- ${signal.term} → ${signal.group} (${signal.direction})`,
        ),
      ].join('\n'),
    [analysis],
  )

  return (
    <ToolShell
      inputTitle="Text"
      outputTitle="Tone read"
      inputAccent="coral"
      outputAccent="mint"
      input={
        <>
          <TextAreaInput
            label="Text to read"
            htmlFor="tone-text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder="Paste an email, a paragraph or a support reply…"
          />
          <Button
            variant="primary"
            onClick={() => setText('')}
            icon={<RotateCcw className="h-4 w-4" aria-hidden />}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Confidence" value={analysis.confidence.label} tone="yellow" hint={`${analysis.confidence.percentage}% confident`} />
            <StatBox label="Formality" value={analysis.formality.label} tone="blue" hint={`${analysis.formality.percentage}% formal`} />
            <StatBox label="Sentiment" value={analysis.sentiment.label} tone="coral" hint={`${analysis.sentiment.percentage}% positive`} />
            <StatBox label="Signals" value={analysis.signals.length} tone="mint" />
          </StatRow>
          <MethodNote>
            This is a keyword-and-phrase read, not a judgement about meaning. Every signal that
            pushed the result is listed below so you can see exactly why the labels came out this way.
          </MethodNote>
          <div aria-live="polite" className="min-w-0">
            {analysis.signals.length === 0 ? (
              <p className="text-sm text-ink-400">
                No tone markers found yet — try a longer passage.
              </p>
            ) : (
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-ink text-left">
                    <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Signal</th>
                    <th className="py-1.5 pr-3 font-display text-xs uppercase tracking-wide">Axis</th>
                    <th className="py-1.5 font-display text-xs uppercase tracking-wide">Pushes towards</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.signals.map((signal) => (
                    <tr key={`${signal.group}-${signal.term}`} className="border-b border-ink-200">
                      <td className="py-1 pr-3 font-mono break-all">{signal.term}</td>
                      <td className="py-1 pr-3">{signal.group}</td>
                      <td className="py-1">{signal.direction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={report} label="Copy report" size="sm" />
            <DownloadButton value={report} filename="tone-report.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 8 — Question / Answer Pair Generator                            */
/* ------------------------------------------------------------------ */

const QUESTION_STARTERS = [
  'who', 'what', 'when', 'where', 'why', 'how', 'which', 'whose', 'whom',
  'is', 'are', 'was', 'were', 'do', 'does', 'did', 'can', 'could', 'would',
  'should', 'will', 'may', 'might', 'have', 'has', 'am',
]

function isQuestion(sentence: string): boolean {
  const trimmed = sentence.trim()
  if (!trimmed) return false
  if (/[?]\s*$/.test(trimmed)) return true
  const firstWord = trimmed.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '')
  if (!firstWord) return false
  return QUESTION_STARTERS.includes(firstWord)
}

interface QaPair {
  question: string
  answer: string
}

function buildQaPairs(text: string, maxAnswers: number): QaPair[] {
  const trimmed = text.trim()
  if (!trimmed) return []

  // Explicit "Q:" / "A:" formatting wins if the author used it.
  const hasExplicit =
    /^\s*(?:q|question)\s*[:.\-]/im.test(trimmed) && /^\s*(?:a|answer)\s*[:.\-]/im.test(trimmed)

  if (hasExplicit) {
    const pairs: QaPair[] = []
    let question = ''
    let answerLines: string[] = []
    for (const raw of lineList(trimmed)) {
      const qMatch = raw.match(/^\s*(?:q|question)\s*[:.\-]\s*(.+)$/i)
      const aMatch = raw.match(/^\s*(?:a|answer)\s*[:.\-]\s*(.+)$/i)
      if (qMatch) {
        if (question && answerLines.length) {
          pairs.push({ question, answer: answerLines.join(' ') })
        }
        question = qMatch[1].trim()
        answerLines = []
      } else if (aMatch) {
        answerLines.push(aMatch[1].trim())
      } else if (question) {
        answerLines.push(raw)
      }
    }
    if (question && answerLines.length) {
      pairs.push({ question, answer: answerLines.join(' ') })
    }
    if (pairs.length > 0) return pairs
  }

  // Otherwise: an interrogative sentence is answered by the sentences that
  // follow it, up to the next question.
  const sentences = sentenceList(trimmed)
  const pairs: QaPair[] = []
  for (let index = 0; index < sentences.length; index += 1) {
    if (!isQuestion(sentences[index])) continue
    const answerParts: string[] = []
    for (let next = index + 1; next < sentences.length; next += 1) {
      if (isQuestion(sentences[next])) break
      answerParts.push(sentences[next])
      if (answerParts.length >= maxAnswers) break
    }
    const answer = answerParts.join(' ').trim()
    if (!answer) continue
    pairs.push({ question: sentences[index].trim(), answer })
  }
  return pairs
}

function QaTool() {
  const [text, setText] = useState('')
  const [maxAnswers, setMaxAnswers] = useState(2)

  const pairs = useMemo(() => buildQaPairs(text, clamp(maxAnswers, 1, 5)), [text, maxAnswers])

  const pairsText = useMemo(
    () => pairs.map((pair) => `Q: ${pair.question}\nA: ${pair.answer}`).join('\n\n'),
    [pairs],
  )

  return (
    <ToolShell
      inputTitle="Passage"
      outputTitle="Q&A pairs"
      inputAccent="yellow"
      outputAccent="blue"
      input={
        <>
          <TextAreaInput
            label="Passage"
            htmlFor="qa-text"
            value={text}
            onChange={setText}
            rows={12}
            placeholder={'How do I reset my password?\nOpen the settings menu and choose Security…\nWhy did my invoice change?\nWe recalculate usage at the end of each cycle.'}
            hint="Either write plain sentences, or use explicit Q: / A: lines."
          />
          <NumberInput
            label="Sentences per answer"
            htmlFor="qa-max"
            value={maxAnswers}
            onChange={(value) => setMaxAnswers(clamp(Math.round(value) || 1, 1, 5))}
            min={1}
            max={5}
            hint="How much context to keep after each question."
          />
          <Button
            variant="primary"
            onClick={() => {
              setText('')
              setMaxAnswers(2)
            }}
            icon={<RotateCcw className="h-4 w-4" aria-hidden />}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Pairs found" value={pairs.length} tone="yellow" />
            <StatBox label="Questions" value={pairs.length} tone="blue" />
            <StatBox label="Sentences in" value={sentenceList(text).length} tone="coral" />
            <StatBox
              label="Coverage"
              value={
                sentenceList(text).length > 0
                  ? `${Math.round((pairs.length / sentenceList(text).length) * 100)}%`
                  : '0%'
              }
              tone="mint"
              hint="pairs ÷ sentences"
            />
          </StatRow>
          <MethodNote>
            Questions are the interrogative sentences in your passage. Each answer is the text that
            follows it, up to the next question. Nothing is reworded.
          </MethodNote>
          <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
            {pairs.length === 0 ? (
              <p className="text-sm text-ink-400">
                No questions found yet — add a sentence that ends with a question mark.
              </p>
            ) : (
              pairs.map((pair, index) => (
                <div key={`${index}-${pair.question.slice(0, 16)}`} className="border-2 border-ink bg-card">
                  <div className="border-b-2 border-ink bg-accent-yellow px-3 py-2 font-display text-sm font-bold">
                    <span className="mr-2 font-mono text-xs text-ink-600">Q{index + 1}</span>
                    {pair.question}
                  </div>
                  <div className="px-3 py-2">
                    <p className="font-mono text-[10px] uppercase tracking-wide text-ink-400">Answer</p>
                    <p className="mt-1 break-words text-sm">{pair.answer}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={pairsText} label="Copy all pairs" size="sm" />
            <DownloadButton value={pairsText} filename="qa-pairs.txt" label="Download .txt" size="sm" />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Tool 13 — FAQ Generator                                              */
/* ------------------------------------------------------------------ */

const PRONOUNS = new Set([
  'it', 'this', 'that', 'there', 'he', 'she', 'they', 'we', 'i', 'you', 'these', 'those',
  'its', 'their', 'our', 'your', 'his', 'her', 'them', 'us', 'me',
])

/** Words that cannot end a subject phrase usefully. */
const WEAK_TAILS = new Set([
  ...PRONOUNS,
  'one', 'ones', 'everything', 'anything', 'something', 'nothing', 'everyone', 'someone',
  'nobody', 'somebody',
])

/** Words that cannot start a subject phrase usefully. */
const WEAK_OPENERS = new Set([
  'every', 'each', 'all', 'some', 'most', 'many', 'few', 'other', 'others', 'another',
  'people', 'users', 'things', 'one', 'ones', 'both', 'either', 'neither', 'nobody',
])

/** Determiners whose subject should read in lower case inside a question. */
const DETERMINERS = new Set([
  'the', 'a', 'an', 'this', 'that', 'these', 'those', 'our', 'my', 'your', 'its', 'their',
])

const CAPABILITY_VERBS = [
  'runs', 'works', 'operates', 'handles', 'supports', 'provides', 'offers', 'includes',
  'uses', 'helps', 'makes', 'gives', 'lets', 'keeps', 'stays', 'lives', 'turns', 'converts',
  'generates', 'creates', 'tracks', 'monitors', 'manages', 'automates', 'syncs', 'exports',
  'imports', 'blocks', 'speeds', 'saves', 'reduces', 'protects', 'checks', 'removes', 'splits',
  'merges', 'combines', 'counts', 'ranks', 'stores', 'sends', 'reads', 'writes',
]

interface FaqItem {
  question: string
  answer: string
  source: 'written' | 'derived'
}

/** Lower-case a leading determiner so the subject reads naturally in a question. */
function tidySubject(subject: string): string {
  const words = subject.trim().split(/\s+/)
  if (words.length === 0) return subject
  if (DETERMINERS.has(words[0].toLowerCase())) {
    words[0] = words[0].toLowerCase()
  }
  return words.join(' ')
}

/** Is this phrase usable as the subject of a question? */
function isGoodSubject(subject: string): boolean {
  const words = subject.trim().split(/\s+/)
  if (words.length === 0 || words.length > 6) return false
  const first = words[0].toLowerCase().replace(/[^a-z]/g, '')
  const last = words[words.length - 1].toLowerCase().replace(/[^a-z]/g, '')
  if (WEAK_OPENERS.has(first)) return false
  if (WEAK_TAILS.has(last)) return false
  return true
}

/** Derive a question from a declarative sentence. */
function deriveQuestion(sentence: string): string | null {
  const clean = sentence.trim().replace(/[.!?]+$/, '')

  const purpose = clean.match(/^To\s+(.+?),\s+(.+)$/i)
  if (purpose) {
    return `How do I ${purpose[1].trim().replace(/^\p{L}/u, (c) => c.toLowerCase())}?`
  }

  const youCan = clean.match(/^You\s+(?:can|could|should|need to|want to|might want to)\s+(.+)$/i)
  if (youCan) {
    return `How do I ${youCan[1].trim()}?`
  }

  const meaning = clean.match(/^(.+?)\s+(?:means|refers to|stands for)\s+(.+)$/i)
  if (meaning && isGoodSubject(meaning[1])) {
    return `What does ${tidySubject(meaning[1])} mean?`
  }

  const definition = clean.match(/^(.+?)\s+(?:is|are)\s+(.+)$/i)
  if (definition && isGoodSubject(definition[1])) {
    return `What is ${tidySubject(definition[1])}?`
  }

  const capability = clean.match(
    new RegExp(`^(.+?)\\s+(?:${CAPABILITY_VERBS.join('|')})\\b`, 'i'),
  )
  if (capability && isGoodSubject(capability[1])) {
    return `What does ${tidySubject(capability[1])} do?`
  }

  return null
}

function buildFaq(text: string): FaqItem[] {
  const trimmed = text.trim()
  if (!trimmed) return []

  const items: FaqItem[] = []
  const seen = new Set<string>()

  const push = (question: string, answer: string, source: FaqItem['source']) => {
    const key = question.toLowerCase().replace(/[^a-z0-9 ]/g, '')
    if (!key || seen.has(key)) return
    seen.add(key)
    items.push({ question, answer, source })
  }

  // 1. Questions the author already wrote.
  const explicit =
    /^\s*(?:q|question)\s*[:.\-]/im.test(trimmed) && /^\s*(?:a|answer)\s*[:.\-]/im.test(trimmed)

  if (explicit) {
    let question = ''
    let answerLines: string[] = []
    const flush = () => {
      if (question && answerLines.length) push(question, answerLines.join(' '), 'written')
      question = ''
      answerLines = []
    }
    for (const raw of lineList(trimmed)) {
      const qMatch = raw.match(/^\s*(?:q|question)\s*[:.\-]\s*(.+)$/i)
      const aMatch = raw.match(/^\s*(?:a|answer)\s*[:.\-]\s*(.+)$/i)
      if (qMatch) {
        flush()
        question = qMatch[1].trim()
      } else if (aMatch) {
        answerLines.push(aMatch[1].trim())
      } else if (question) {
        answerLines.push(raw)
      }
    }
    flush()
  } else {
    const sentences = sentenceList(trimmed)
    for (let index = 0; index < sentences.length; index += 1) {
      if (!isQuestion(sentences[index])) continue
      const answerParts: string[] = []
      for (let next = index + 1; next < sentences.length; next += 1) {
        if (isQuestion(sentences[next])) break
        answerParts.push(sentences[next])
        if (answerParts.length >= 2) break
      }
      const answer = answerParts.join(' ').trim()
      if (answer) push(sentences[index].trim(), answer, 'written')
    }
  }

  // 2. Questions derived from the statements themselves.
  for (const sentence of sentenceList(trimmed)) {
    if (isQuestion(sentence)) continue
    const question = deriveQuestion(sentence)
    if (question) push(question, sentence.trim(), 'derived')
  }

  return items
}

function FaqTool() {
  const [text, setText] = useState('')
  const [maxItems, setMaxItems] = useState(12)

  const allItems = useMemo(() => buildFaq(text), [text])
  const items = allItems.slice(0, clamp(maxItems, 1, 50))

  const markdown = useMemo(
    () =>
      items
        .map((item) => `## ${item.question}\n\n${item.answer}`)
        .join('\n\n'),
    [items],
  )

  const csv = useMemo(
    () => unparse(items.map((item) => ({ Question: item.question, Answer: item.answer }))),
    [items],
  )

  return (
    <ToolShell
      inputTitle="Knowledge passage"
      outputTitle="FAQ"
      inputAccent="blue"
      outputAccent="mint"
      input={
        <>
          <TextAreaInput
            label="Passage"
            htmlFor="faq-text"
            value={text}
            onChange={setText}
            rows={14}
            placeholder={
              'OpenKit runs entirely in your browser.\nIt never uploads your files.\nEvery tool works offline once loaded.\nTo reset a tool, clear the input fields and press Reset.'
            }
            hint="Write plain sentences — questions get turned into FAQ entries automatically."
          />
          <NumberInput
            label="Maximum entries"
            htmlFor="faq-max"
            value={maxItems}
            onChange={(value) => setMaxItems(clamp(Math.round(value) || 1, 1, 50))}
            min={1}
            max={50}
          />
          <Button
            variant="primary"
            onClick={() => {
              setText('')
              setMaxItems(12)
            }}
            icon={<RotateCcw className="h-4 w-4" aria-hidden />}
          >
            Reset
          </Button>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="FAQ entries" value={items.length} tone="yellow" />
            <StatBox
              label="Written by you"
              value={items.filter((item) => item.source === 'written').length}
              tone="blue"
            />
            <StatBox
              label="Derived"
              value={items.filter((item) => item.source === 'derived').length}
              tone="coral"
            />
            <StatBox label="Sentences in" value={sentenceList(text).length} tone="mint" />
          </StatRow>
          <MethodNote>
            Questions you wrote are kept as they are. Other entries are derived from statements in the
            passage by matching definitional and capability patterns — check them before publishing.
          </MethodNote>
          <div aria-live="polite" className="flex min-w-0 flex-col gap-3">
            {items.length === 0 ? (
              <p className="text-sm text-ink-400">
                No FAQ entries yet — add sentences that define or describe something.
              </p>
            ) : (
              items.map((item, index) => (
                <div key={`${index}-${item.question}`} className="border-2 border-ink bg-card">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink bg-accent-blue px-3 py-2">
                    <p className="font-display text-sm font-bold break-words">{item.question}</p>
                    <span className="chip shrink-0 bg-card text-[10px]">
                      {item.source === 'written' ? 'written' : 'derived'}
                    </span>
                  </div>
                  <p className="px-3 py-2 break-words text-sm">{item.answer}</p>
                </div>
              ))
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton value={markdown} label="Copy as Markdown" size="sm" />
            <DownloadButton
              value={markdown}
              filename="faq.md"
              mime="text/markdown;charset=utf-8"
              label="Download .md"
              size="sm"
            />
            <DownloadButton
              value={csv}
              filename="faq.csv"
              mime="text/csv;charset=utf-8"
              label="Download .csv"
              size="sm"
            />
          </div>
        </>
      }
    />
  )
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

export default function AiAnalysisTool({ tool }: ToolComponentProps) {
  switch (tool.id) {
    case 'ai-summary-generator':
      return <SummaryTool />
    case 'ai-keyword-extractor':
      return <KeywordTool />
    case 'ai-tone-detector':
      return <ToneTool />
    case 'ai-qa-generator':
      return <QaTool />
    case 'ai-faq-generator':
      return <FaqTool />
    default:
      return null
  }
}
