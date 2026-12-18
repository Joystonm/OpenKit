import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { ToolShell } from '@/components/tools/ToolShell'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/ActionButtons'
import { ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { capitalise, createRng, hashString, shuffle, uncapitalise } from './shared'

type Mode = 'cold-outreach' | 'investor-pitch' | 'partnership'

const MODES: Array<{ id: Mode; label: string; hint: string }> = [
  {
    id: 'cold-outreach',
    label: 'Cold outreach',
    hint: 'A first email to a prospect you have never spoken to.',
  },
  {
    id: 'investor-pitch',
    label: 'Investor pitch',
    hint: 'A short introduction to an investor or fund.',
  },
  {
    id: 'partnership',
    label: 'Partnership',
    hint: 'A proposal to work with another business.',
  },
]

interface SubjectOption {
  text: string
  score: 'High' | 'Medium' | 'Low'
  note: string
}

interface EmailSection {
  label: string
  body: string
}

const HIGH = 'High'
const MEDIUM = 'Medium'
const LOW = 'Low'

function buildSubjects(
  mode: Mode,
  offering: string,
  recipientCompany: string,
): SubjectOption[] {
  const company = recipientCompany.trim() || '{{recipient_company}}'
  const offer = offering.trim() || '{{offering}}'

  const templates: Record<Mode, SubjectOption[]> = {
    'cold-outreach': [
      {
        text: `A ${offer} idea for ${company}`,
        score: HIGH,
        note: 'Names a concrete thing and who it is for. Specific beats clever — the reader can tell in two seconds what the email is about.',
      },
      {
        text: `15 minutes about ${offer}`,
        score: HIGH,
        note: 'Small, specific ask. Low effort to say yes to, and the number signals you have done this before.',
      },
      {
        text: `Quick question about ${company}`,
        score: MEDIUM,
        note: 'Curiosity gap, but says nothing about the offer — reply rates usually rely on the first line to pay it off.',
      },
      {
        text: `${offer} for teams like yours`,
        score: MEDIUM,
        note: 'Broad. Reads like a template and may not be personalised enough to survive a busy inbox.',
      },
      {
        text: `Saw something at ${company}`,
        score: LOW,
        note: 'Familiar opener, but it makes the recipient do the work. Without a specific detail it usually gets archived.',
      },
    ],
    'investor-pitch': [
      {
        text: `Raising {{raise_amount}} for {{use_of_funds}}`,
        score: HIGH,
        note: 'The two numbers an investor scans for — the round and the use of funds — are in the subject, before they open it.',
      },
      {
        text: `${capitalise(offer)} — what we do and why now`,
        score: HIGH,
        note: 'Clear category plus a timeline. Efficient for an investor who reviews many decks a day.',
      },
      {
        text: `{{traction_metric}} and growing`,
        score: MEDIUM,
        note: 'A number in the subject is strong, but you need to name the metric for it to land.',
      },
      {
        text: `Why we are building ${offer}`,
        score: MEDIUM,
        note: 'Positioning-led. Works if you already have a known brand in the space.',
      },
      {
        text: `Intro: ${company} × {{your_company}}`,
        score: LOW,
        note: 'Patterned like a partnership rather than an investment. Use it only if you also have an angle beyond the capital.',
      },
    ],
    partnership: [
      {
        text: `${recipientCompany || '{{recipient_company}}'} × {{sender_company}}`,
        score: HIGH,
        note: 'Two names, one idea — instantly readable and easy to forward internally.',
      },
      {
        text: `Proposal: ${offer}`,
        score: HIGH,
        note: 'Plain and direct. Tells the reader exactly what is attached.',
      },
      {
        text: `A shared win for ${company}`,
        score: MEDIUM,
        note: 'Benefit-led framing. It needs the first line of the email to make the win concrete.',
      },
      {
        text: `Quick idea for your customers`,
        score: MEDIUM,
        note: 'Broad but honest about what it is. Fine for a warm introduction, weak as a cold approach.',
      },
      {
        text: `Thought you might be interested`,
        score: LOW,
        note: 'No signal at all. Almost always ignored.',
      },
    ],
  }

  const rng = createRng(hashString(`${mode}|${offering}|${recipientCompany}`))
  return shuffle(templates[mode], rng)
}

function buildSections(
  mode: Mode,
  fields: {
    senderName: string
    senderCompany: string
    recipientName: string
    recipientCompany: string
    offering: string
    keyPoints: string[]
  },
): EmailSection[] {
  const sender = fields.senderName.trim() || '{{sender_name}}'
  const senderCompany = fields.senderCompany.trim() || '{{sender_company}}'
  const recipient = fields.recipientName.trim() || '{{recipient_first_name}}'
  const recipientCompany = fields.recipientCompany.trim() || '{{recipient_company}}'
  const offering = fields.offering.trim() || '{{offering}}'
  const points = fields.keyPoints.filter(Boolean)
  const pointSentence = points.length > 0 ? points.map(capitalise).join('. ') + '.' : '{{key_point}}'

  if (mode === 'investor-pitch') {
    return [
      {
        label: 'Hook',
        body: `We are building ${offering} for {{market}}. ${capitalise(
          pointSentence,
        )}`,
      },
      {
        label: 'Credibility',
        body: `${senderCompany} — founded by ${sender}. ${pointSentence}`,
      },
      {
        label: 'The offer',
        body: `We are raising {{raise_amount}} to {{use_of_funds}}. Runway to {{runway_months}}.`,
      },
      {
        label: 'Proof',
        body: points.length > 0
          ? points.map((point) => `- ${capitalise(point)}`).join('\n')
          : '- {{traction_metric}}\n- {{revenue_or_users}}\n- {{customer_logos_or_quotes}}',
      },
      {
        label: 'The ask',
        body: `If this fits your thesis, I would welcome 30 minutes to walk you through the model and the round.`,
      },
      {
        label: 'Sign-off',
        body: `Best,\n${sender}\n${senderCompany}\n{{sender_email}}`,
      },
    ]
  }

  if (mode === 'partnership') {
    return [
      {
        label: 'Hook',
        body: `${recipientCompany} and ${senderCompany} serve the same customer, and there is a gap between what each of us does well.`,
      },
      {
        label: 'Credibility',
        body: `We are ${senderCompany}, and we ${pointSentence}`,
      },
      {
        label: 'The offer',
        body: `A joint pilot around ${offering}: ${pointSentence}`,
      },
      {
        label: 'Proof',
        body: points.length > 0
          ? points.map((point) => `- ${capitalise(point)}`).join('\n')
          : '- {{partner_case_study}}\n- {{audience_overlap}}\n- {{expected_reach}}',
      },
      {
        label: 'The ask',
        body: `Would a 20-minute scoping call next week make sense to see whether the overlap is worth testing?`,
      },
      {
        label: 'Sign-off',
        body: `Best,\n${sender}\n${senderCompany}\n{{sender_email}}`,
      },
    ]
  }

  return [
    {
      label: 'Hook',
      body: `${recipient} — I know ${recipientCompany} is busy, so I will keep this to one idea: ${offering}.`,
    },
    {
      label: 'Credibility',
      body: `We are ${senderCompany}. ${pointSentence}`,
    },
    {
      label: 'The offer',
      body: `What we do: ${offering}. For teams like yours that usually means: ${uncapitalise(
        offering,
      )} — with none of the setup cost.`,
    },
    {
      label: 'Proof',
      body:
        points.length > 0
          ? points.map((point) => `- ${capitalise(point)}`).join('\n')
          : '- {{proof_point}}\n- {{short_case_study}}\n- {{time_saved}}',
    },
    {
      label: 'The ask',
      body: `Would you be open to 15 minutes next week to see whether it is relevant? If not, no problem — I will not follow up twice.`,
    },
    {
      label: 'Sign-off',
      body: `Best,\n${sender}\n${senderCompany}\n{{sender_email}}`,
    },
  ]
}

export default function PitchEmailBuilderTool({ tool }: ToolComponentProps) {
  void tool

  const [mode, setMode] = useState<Mode>('cold-outreach')
  const [senderName, setSenderName] = useState('')
  const [senderCompany, setSenderCompany] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [recipientCompany, setRecipientCompany] = useState('')
  const [offering, setOffering] = useState('')
  const [keyPoints, setKeyPoints] = useState('')

  const result = useMemo(() => {
    try {
      const points = keyPoints
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
      const subjects = buildSubjects(mode, offering, recipientCompany)
      const sections = buildSections(mode, {
        senderName,
        senderCompany,
        recipientName,
        recipientCompany,
        offering,
        keyPoints: points,
      })
      const body = sections.map((section) => section.body).join('\n\n')
      const email = `Subject: ${subjects[0].text}\n\n${body}`
      return { subjects, sections, body, email, error: null }
    } catch (error) {
      return {
        subjects: [] as SubjectOption[],
        sections: [] as EmailSection[],
        body: '',
        email: '',
        error:
          error instanceof Error
            ? error.message
            : 'The pitch email could not be generated.',
      }
    }
  }, [mode, senderName, senderCompany, recipientName, recipientCompany, offering, keyPoints])

  const reset = () => {
    setMode('cold-outreach')
    setSenderName('')
    setSenderCompany('')
    setRecipientName('')
    setRecipientCompany('')
    setOffering('')
    setKeyPoints('')
  }

  const activeMode = MODES.find((entry) => entry.id === mode)

  return (
    <ToolShell
      inputTitle="Your pitch"
      outputTitle="Email"
      inputAccent="coral"
      outputAccent="yellow"
      input={
        <>
          <div className="min-w-0">
            <label className="label" htmlFor="pe-mode">
              Email type
            </label>
            <select
              id="pe-mode"
              className="select"
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
            >
              {MODES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
            {activeMode && <p className="hint mt-1">{activeMode.hint}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="pe-sender-name">
                Your name
              </label>
              <input
                id="pe-sender-name"
                className="input"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Ada Lovelace"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="pe-sender-company">
                Your company
              </label>
              <input
                id="pe-sender-company"
                className="input"
                value={senderCompany}
                onChange={(e) => setSenderCompany(e.target.value)}
                placeholder="Northwind Studio"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="label" htmlFor="pe-recipient-name">
                Recipient name
              </label>
              <input
                id="pe-recipient-name"
                className="input"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Grace"
              />
            </div>
            <div className="min-w-0">
              <label className="label" htmlFor="pe-recipient-company">
                Recipient company
              </label>
              <input
                id="pe-recipient-company"
                className="input"
                value={recipientCompany}
                onChange={(e) => setRecipientCompany(e.target.value)}
                placeholder="Acme Coffee"
              />
            </div>
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="pe-offering">
              What are you offering?
            </label>
            <textarea
              id="pe-offering"
              className="textarea"
              rows={2}
              value={offering}
              onChange={(e) => setOffering(e.target.value)}
              placeholder="a bookkeeping service that closes the books by Friday every week"
            />
          </div>

          <div className="min-w-0">
            <label className="label" htmlFor="pe-points">
              Key points (one per line)
            </label>
            <textarea
              id="pe-points"
              className="textarea"
              rows={4}
              value={keyPoints}
              onChange={(e) => setKeyPoints(e.target.value)}
              placeholder={'We have closed the books for 40 cafés\nSetup takes one afternoon\nFixed monthly fee, no lock-in'}
            />
            <p className="hint mt-1">
              Each line becomes a proof point. Leave it empty to get placeholders instead.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
              Reset
            </Button>
          </div>
        </>
      }
      output={
        <>
          {result.error && (
            <ErrorState
              title="Email could not be generated"
              message={result.error}
              onRetry={reset}
            />
          )}

          <div className="min-w-0">
            <div className="label">Subject line options</div>
            <ul className="flex flex-col gap-2">
              {result.subjects.map((subject, index) => (
                <li key={`${index}-${subject.text}`} className="border-2 border-ink bg-card p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 break-words font-display text-sm font-bold">
                      {subject.text}
                    </span>
                    <span
                      className={`chip ${
                        subject.score === HIGH
                          ? 'chip-mint'
                          : subject.score === MEDIUM
                            ? 'chip-yellow'
                            : 'chip-coral'
                      }`}
                    >
                      Open chance: {subject.score}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-600">{subject.note}</p>
                  <div className="mt-2">
                    <CopyButton value={subject.text} label="Copy subject" size="sm" />
                  </div>
                  {index === 0 && (
                    <p className="mt-1 font-mono text-[11px] text-ink-400">
                      Used as the subject in the email below.
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="min-w-0">
            <div className="label">Body structure</div>
            <div className="flex flex-col gap-2">
              {result.sections.map((section) => (
                <div key={section.label} className="border-2 border-ink bg-card p-3">
                  <div className="font-display text-xs font-bold uppercase tracking-wider text-ink-600">
                    {section.label}
                  </div>
                  <pre className="mt-1 whitespace-pre-wrap break-words font-sans text-sm">
                    {section.body}
                  </pre>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton value={result.email} label="Copy full email" size="sm" />
            <CopyButton value={result.body} label="Copy body only" size="sm" />
          </div>

          <div className="min-w-0">
            <div className="label">Full email</div>
            <pre className="output-area max-h-[420px] overflow-auto whitespace-pre-wrap break-words">
              {result.email || 'Fill in the fields to build your email.'}
            </pre>
          </div>

          <p className="hint">
            Anything you have not filled in stays as a{' '}
            <span className="font-mono">{'{{placeholder}}'}</span> so you can find and replace it
            before sending.
          </p>
        </>
      }
    />
  )
}
