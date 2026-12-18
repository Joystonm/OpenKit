import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { ToolInput } from '@/components/tools/TextToolFrame'
import { Button } from '@/components/ui/Button'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { EmptyState } from '@/components/ui/EmptyState'
import { ListOrdered, RefreshCw } from 'lucide-react'
import type { ToolComponentProps } from '@/types/tool'
import { OutputHeading, Tag } from './social-ui'

interface PollPlatform {
  id: string
  label: string
  /** How many options this platform allows. */
  maxOptions: number
  minOptions: number
  /** Extra characters reserved by the platform's own chrome. */
  reserved: number
  limit: number
  hint: string
}

const PLATFORMS: PollPlatform[] = [
  {
    id: 'x',
    label: 'X (Twitter) poll',
    maxOptions: 4,
    minOptions: 2,
    reserved: 0,
    limit: 280,
    hint: 'Up to 4 options, 25 characters each.',
  },
  {
    id: 'instagram',
    label: 'Instagram Stories poll',
    maxOptions: 3,
    minOptions: 2,
    reserved: 0,
    limit: 100,
    hint: '2 or 3 options, short question only.',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn poll',
    maxOptions: 4,
    minOptions: 2,
    reserved: 0,
    limit: 255,
    hint: 'Up to 4 options.',
  },
  {
    id: 'tiktok',
    label: 'TikTok poll',
    maxOptions: 2,
    minOptions: 2,
    reserved: 0,
    limit: 100,
    hint: 'Two options only.',
  },
]

interface QuestionTemplate {
  id: string
  /** Builds the question from the topic. */
  question: (topic: string) => string
  /** Builds the option list from the topic. */
  options: (topic: string) => string[]
  /** A reply people can post under the poll to keep the conversation going. */
  reply: (topic: string, optionCount: number) => string
}

const TEMPLATES: QuestionTemplate[] = [
  {
    id: 'prefer',
    question: (topic) => `Which ${topic} would you pick?`,
    options: (topic) => [
      `The budget ${topic}`,
      `The premium ${topic}`,
      `The everyday ${topic}`,
      'Something else entirely',
    ],
    reply: (topic) =>
      `Curious what won the poll — if you picked something else, tell us which ${topic} you actually want.`,
  },
  {
    id: 'frequency',
    question: (topic) => `How often do you use ${topic}?`,
    options: (topic) => [
      `Every day with ${topic}`,
      'Once or twice a week',
      'Once a month',
      'Only when I need to',
    ],
    reply: (topic) =>
      `The pattern in the answers tells us a lot about how ${topic} fits into real life. What did we miss?`,
  },
  {
    id: 'feeling',
    question: (topic) => `How do you feel about ${topic}?`,
    options: () => ['Love it', 'Like it', 'Not sure yet', 'Not for me'],
    reply: (topic) => `Thanks for voting on ${topic} — reply and tell us what would move your answer.`,
  },
  {
    id: 'when',
    question: (topic) => `When do you need ${topic} most?`,
    options: () => ['Right now', 'Later this week', 'Later this month', 'I am still deciding'],
    reply: (topic) =>
      `Knowing when people need ${topic} helps us plan ahead. Does the timing work for you?`,
  },
  {
    id: 'learn',
    question: (topic) => `What would you most like to learn about ${topic}?`,
    options: () => ['The basics', 'Practical how-to', 'Common mistakes', 'Advanced techniques'],
    reply: (topic) =>
      `We will turn the most-voted answer into a full guide on ${topic}. What should it cover?`,
  },
  {
    id: 'switch',
    question: (topic) => `Have you tried ${topic} yet?`,
    options: () => ['Yes, and I love it', 'Yes, but not for me', 'Not yet', 'What is it?'],
    reply: (topic) =>
      `If ${topic} is still unfamiliar, reply and we will send you the short version.`,
  },
]

/** Turn free text into a lower-case phrase usable inside a sentence. */
function topicPhrase(topic: string): string {
  const cleaned = topic.trim().replace(/\s+/g, ' ')
  if (cleaned === '') return 'this topic'
  return cleaned
}

/** Cut an option to the length a poll button can display cleanly. */
function shortenOption(value: string, max: number): string {
  if (value.length <= max) return value
  return `${value.slice(0, Math.max(1, max - 1)).trimEnd()}…`
}

export default function PollGenerator({ tool }: ToolComponentProps) {
  const [topic, setTopic] = useState('')
  const [platformId, setPlatformId] = useState('x')
  const [goal, setGoal] = useState('engagement')
  const [variantOffset, setVariantOffset] = useState(0)

  const platform = PLATFORMS.find((p) => p.id === platformId) ?? PLATFORMS[0]
  const phrase = topicPhrase(topic)

  const polls = useMemo(() => {
    const optionCount = platform.maxOptions
    // Rotate the template order so "Next variant" produces a different set.
    const ordered = TEMPLATES.map(
      (_, index) => TEMPLATES[(index + variantOffset) % TEMPLATES.length],
    )
    return ordered.slice(0, 4).map((template) => {
      const rawOptions = template.options(phrase)
      const options = rawOptions
        .slice(0, optionCount)
        .map((option) => shortenOption(option, 25))
      const question = shortenOption(template.question(phrase), platform.limit - 40)
      // X counts the question plus one line break per option.
      const bodyLength =
        question.length + 1 + options.reduce((sum, option) => sum + option.length, 0) + options.length
      return {
        id: template.id,
        question,
        options,
        reply: template.reply(phrase, options.length),
        bodyLength,
        fits: bodyLength <= platform.limit,
      }
    })
  }, [phrase, platform, variantOffset])

  const pollText = useMemo(
    () =>
      polls
        .map((poll, index) => {
          const lines = [
            `${index + 1}. ${poll.question}`,
            ...poll.options.map((option, i) => `   ${String.fromCharCode(65 + i)}) ${option}`),
            `   Reply prompt: ${poll.reply}`,
          ]
          return lines.join('\n')
        })
        .join('\n\n'),
    [polls],
  )

  const reset = () => {
    setTopic('')
    setPlatformId('x')
    setGoal('engagement')
    setVariantOffset(0)
  }

  return (
    <ToolShell
      inputTitle="Your poll"
      outputTitle="Poll ideas"
      inputAccent="mint"
      outputAccent="yellow"
      input={
        <>
          <ToolInput
            id="pg-topic"
            label="Topic"
            value={topic}
            onChange={setTopic}
            placeholder="home coffee"
            hint="The subject the poll is about, e.g. “sourdough baking”."
          />

          <div>
            <label className="label" htmlFor="pg-platform">
              Platform
            </label>
            <select
              id="pg-platform"
              className="select"
              value={platformId}
              onChange={(e) => setPlatformId(e.target.value)}
            >
              {PLATFORMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <p className="hint mt-1">{platform.hint}</p>
          </div>

          <div>
            <label className="label" htmlFor="pg-goal">
              What is the poll for?
            </label>
            <select
              id="pg-goal"
              className="select"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            >
              <option value="engagement">Boost engagement</option>
              <option value="research">Research your audience</option>
              <option value="launch">Validate a launch idea</option>
              <option value="fun">Just for fun</option>
            </select>
            <p className="hint mt-1">
              {goal === 'engagement' && 'Questions that are quick to answer get the most votes.'}
              {goal === 'research' && 'Questions that map to a real decision give you useful answers.'}
              {goal === 'launch' && 'Poll options should read like roadmap items.'}
              {goal === 'fun' && 'Low-stakes questions keep the tone light.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              icon={<RefreshCw className="h-4 w-4" aria-hidden />}
              onClick={() => setVariantOffset((prev) => (prev + 1) % TEMPLATES.length)}
            >
              Next variant
            </Button>
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {topic.trim() === '' ? (
            <EmptyState
              icon={<ListOrdered className="h-6 w-6" aria-hidden />}
              title="No topic yet"
              description="Enter what the poll is about and four ready-to-post polls appear here."
            />
          ) : (
            <>
              <StatRow>
                <StatBox label="Polls" value={polls.length} tone="yellow" />
                <StatBox
                  label="Options"
                  value={`${platform.minOptions}–${platform.maxOptions}`}
                  tone="mint"
                />
                <StatBox label="Question limit" value={platform.limit} tone="blue" />
                <StatBox
                  label="Longest poll"
                  value={Math.max(...polls.map((p) => p.bodyLength))}
                  tone="coral"
                  hint="characters, X-style count"
                />
              </StatRow>

              <OutputHeading>Ready to post</OutputHeading>
              <div className="flex flex-col gap-3">
                {polls.map((poll, index) => (
                  <article key={poll.id} className="border-2 border-ink bg-card p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Tag tone="yellow">Poll {index + 1}</Tag>
                      <Tag tone={poll.fits ? 'mint' : 'coral'}>
                        {poll.fits ? 'fits the limit' : `${poll.bodyLength - platform.limit} over`}
                      </Tag>
                    </div>
                    <h4 className="mt-2 font-display text-base font-bold">{poll.question}</h4>
                    <ul className="mt-2 flex flex-col gap-1">
                      {poll.options.map((option, i) => (
                        <li
                          key={`${poll.id}-${option}`}
                          className="border-2 border-ink-200 px-2 py-1 text-sm"
                        >
                          <span className="font-mono font-bold">{String.fromCharCode(65 + i)}.</span>{' '}
                          {option}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 border-l-4 border-accent-mint bg-card px-2 py-1 text-sm">
                      <span className="font-display text-[10px] font-bold uppercase tracking-wide">
                        Suggested reply
                      </span>
                      <br />
                      {poll.reply}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <CopyButton
                        value={`${poll.question}\n${poll.options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join('\n')}\n\n${poll.reply}`}
                        label="Copy poll"
                        size="sm"
                      />
                    </div>
                  </article>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <CopyButton value={pollText} label="Copy all polls" size="sm" />
                <DownloadButton
                  value={pollText}
                  filename="poll-ideas.txt"
                  label="Download .txt"
                  size="sm"
                />
              </div>

              <p className="hint">
                {tool.name} writes the questions and options for you — every poll can be edited
                before you post it.
              </p>
            </>
          )}
        </>
      }
    />
  )
}
