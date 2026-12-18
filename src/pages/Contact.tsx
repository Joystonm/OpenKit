import { useState } from 'react'
import { CheckCircle2, Lightbulb, Mail, MessageSquare, Send } from 'lucide-react'
import { useSeo } from '@/hooks/useSeo'
import { CATEGORIES } from '@/data/categories'
import { submitFeedback, submitSuggestion, ApiError } from '@/services/api'
import type { FeedbackType } from '@/types/tool'

export default function ContactPage() {
  useSeo({
    title: 'Contact',
    description:
      'Suggest a tool, report a bug or say hello. Feedback and suggestions are stored anonymously in the OpenKit Convex database — no account needed.',
    path: '/contact',
  })

  return (
    <div className="container-page section">
      <header className="max-w-3xl">
        <span className="chip chip-blue">Contact</span>
        <h1 className="mt-3 font-display text-4xl font-bold sm:text-5xl">Get in touch</h1>
        <p className="mt-4 text-pretty text-lg leading-relaxed text-ink-600">
          Found a bug, want a tool that isn&rsquo;t here, or just want to say hello? Both forms
          below go straight to the maintainers. No account, no email address, no tracking.
        </p>
        <p className="mt-4 inline-flex items-center gap-2 border-2 border-ink bg-accent-yellow px-3 py-2 text-sm font-medium">
          <Mail className="h-4 w-4" aria-hidden />
          No inbox, no tickets — both forms below go straight to the Convex database.
        </p>
      </header>

      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <SuggestionForm />
        <FeedbackForm />
      </div>
    </div>
  )
}

function SuggestionForm() {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0]?.id ?? 'utilities')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [message, setMessage] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setStatus('sending')
    setMessage('')
    try {
      await submitSuggestion({ name, description, category })
      setStatus('sent')
      setName('')
      setDescription('')
    } catch (error) {
      setStatus('error')
      setMessage(
        error instanceof ApiError
          ? error.message
          : 'Something went wrong. Please try again in a moment.',
      )
    }
  }

  return (
    <section className="border-2 border-ink bg-card">
      <div className="flex items-center gap-3 border-b-2 border-ink bg-accent-yellow px-5 py-4">
        <Lightbulb className="h-5 w-5" aria-hidden />
        <h2 className="font-display text-lg font-bold">Suggest a tool</h2>
      </div>

      <form onSubmit={submit} className="space-y-4 p-5">
        <div>
          <label className="label" htmlFor="suggestion-name">
            Tool name
          </label>
          <input
            id="suggestion-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={120}
            placeholder="e.g. EXIF Data Remover"
          />
        </div>

        <div>
          <label className="label" htmlFor="suggestion-category">
            Category
          </label>
          <select
            id="suggestion-category"
            className="select"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {CATEGORIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="suggestion-description">
            What should it do?
          </label>
          <textarea
            id="suggestion-description"
            className="textarea min-h-[120px]"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
            maxLength={1000}
            placeholder="Describe the job this tool would do and why it would be useful."
          />
        </div>

        <button type="submit" disabled={status === 'sending'} className="btn btn-md btn-primary">
          <Send className="h-4 w-4" aria-hidden />
          {status === 'sending' ? 'Sending…' : 'Send suggestion'}
        </button>

        <FormStatus status={status} message={message} />
      </form>
    </section>
  )
}

function FeedbackForm() {
  const [toolId, setToolId] = useState('')
  const [feedbackType, setFeedbackType] = useState<FeedbackType>('bug')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setStatus('sending')
    setError('')
    try {
      await submitFeedback({ toolId: toolId.trim(), feedbackType, message })
      setStatus('sent')
      setMessage('')
      setToolId('')
    } catch (caught) {
      setStatus('error')
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Something went wrong. Please try again in a moment.',
      )
    }
  }

  return (
    <section className="border-2 border-ink bg-card">
      <div className="flex items-center gap-3 border-b-2 border-ink bg-accent-blue px-5 py-4">
        <MessageSquare className="h-5 w-5" aria-hidden />
        <h2 className="font-display text-lg font-bold">Report a problem</h2>
      </div>

      <form onSubmit={submit} className="space-y-4 p-5">
        <div>
          <label className="label" htmlFor="feedback-tool">
            Which tool? (slug or name)
          </label>
          <input
            id="feedback-tool"
            className="input"
            value={toolId}
            onChange={(event) => setToolId(event.target.value)}
            maxLength={120}
            placeholder="e.g. image-compressor"
          />
          <p className="hint mt-1">Optional — leave blank for general feedback.</p>
        </div>

        <div>
          <label className="label" htmlFor="feedback-type">
            Type
          </label>
          <select
            id="feedback-type"
            className="select"
            value={feedbackType}
            onChange={(event) => setFeedbackType(event.target.value as FeedbackType)}
          >
            <option value="bug">Something is broken</option>
            <option value="feature">Feature request</option>
            <option value="praise">It works nicely</option>
            <option value="other">Something else</option>
          </select>
        </div>

        <div>
          <label className="label" htmlFor="feedback-message">
            Message
          </label>
          <textarea
            id="feedback-message"
            className="textarea min-h-[120px]"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            required
            maxLength={2000}
            placeholder="What happened, and what did you expect instead?"
          />
        </div>

        <button type="submit" disabled={status === 'sending'} className="btn btn-md btn-secondary">
          <Send className="h-4 w-4" aria-hidden />
          {status === 'sending' ? 'Sending…' : 'Send feedback'}
        </button>

        <FormStatus status={status} message={error} />
      </form>
    </section>
  )
}

function FormStatus({
  status,
  message,
}: {
  status: 'idle' | 'sending' | 'sent' | 'error'
  message: string
}) {
  if (status === 'sent') {
    return (
      <p className="flex items-center gap-2 border-2 border-ink bg-accent-mint px-3 py-2 text-sm font-medium">
        <CheckCircle2 className="h-4 w-4" aria-hidden />
        Thank you — that has been recorded. Thanks for helping.
      </p>
    )
  }
  if (status === 'error') {
    return (
      <p className="border-2 border-ink bg-accent-coral px-3 py-2 text-sm font-medium" role="alert">
        {message}
      </p>
    )
  }
  return null
}
