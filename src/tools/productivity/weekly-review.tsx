import { useMemo, useState } from 'react'
import { ToolShell, StatBox, StatRow } from '@/components/tools/ToolShell'
import { CopyButton, DownloadButton } from '@/components/ui/ActionButtons'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState } from '@/components/ui/EmptyState'
import type { ToolComponentProps } from '@/types/tool'
import { RangeField, TextAreaField, TextField } from './ui'
import { useStoredState } from './storage'
import { WEEKLY_REVIEW_PROMPTS } from './templates'

interface Action {
  id: string
  text: string
  done: boolean
}

interface Review {
  id: string
  week: string
  wins: string
  challenges: string
  next: string
  rating: number
  actions: Action[]
  savedAt: number
}

interface Store {
  draft: Review
  saved: Review[]
}

const STORAGE_KEY = 'openkit.weekly-review'

let idCounter = 0
function makeId(): string {
  idCounter += 1
  return `review-${Date.now()}-${idCounter}`
}

/** "Week of 6 Dec 2026" — the default label for a new review. */
function defaultWeekLabel(): string {
  const now = new Date()
  return `Week of ${now.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`
}

function emptyDraft(): Review {
  return {
    id: makeId(),
    week: defaultWeekLabel(),
    wins: '',
    challenges: '',
    next: '',
    rating: 5,
    actions: [],
    savedAt: 0,
  }
}

const INITIAL: Store = { draft: emptyDraft(), saved: [] }

/**
 * A guided weekly review: prompts for wins, challenges and next week, a
 * rating, and a short action list. Reviews are saved in the browser so you
 * can look back at the trend.
 */
export default function WeeklyReviewTool(_props: ToolComponentProps) {
  const [store, setStore, resetStore] = useStoredState<Store>(STORAGE_KEY, INITIAL)
  const [actionText, setActionText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  const draft = store.draft

  const updateDraft = (patch: Partial<Review>) =>
    setStore((prev) => ({ ...prev, draft: { ...prev.draft, ...patch } }))

  const addAction = () => {
    const text = actionText.trim()
    if (!text) {
      setError('Type an action before adding it.')
      return
    }
    setError(null)
    updateDraft({
      actions: [...draft.actions, { id: makeId(), text, done: false }],
    })
    setActionText('')
  }

  const toggleAction = (id: string) =>
    updateDraft({
      actions: draft.actions.map((a) => (a.id === id ? { ...a, done: !a.done } : a)),
    })

  const removeAction = (id: string) =>
    updateDraft({ actions: draft.actions.filter((a) => a.id !== id) })

  const saveReview = () => {
    if (!draft.wins.trim() && !draft.challenges.trim() && !draft.next.trim()) {
      setError('Fill in at least one section before saving the review.')
      return
    }
    setError(null)
    const snapshot: Review = {
      ...draft,
      id: makeId(),
      savedAt: Date.now(),
    }
    setStore((prev) => ({ ...prev, saved: [snapshot, ...prev.saved].slice(0, 52) }))
    updateDraft({ ...emptyDraft(), id: draft.id })
  }

  const loadReview = (review: Review) => {
    setEditingId(review.id)
    updateDraft({ ...review, id: makeId(), savedAt: 0 })
    setError(null)
  }

  const deleteReview = (id: string) =>
    setStore((prev) => ({ ...prev, saved: prev.saved.filter((r) => r.id !== id) }))

  const clearAll = () => {
    resetStore()
    setActionText('')
    setError(null)
    setEditingId(null)
  }

  const completedActions = draft.actions.filter((a) => a.done).length

  const averageRating = useMemo(() => {
    if (store.saved.length === 0) return '—'
    const sum = store.saved.reduce((acc, r) => acc + r.rating, 0)
    return (sum / store.saved.length).toFixed(1)
  }, [store.saved])

  const exportText = useMemo(() => {
    const head = `${draft.week}\nRating: ${draft.rating}/10\n`
    const body = [
      `## Wins\n${draft.wins.trim() || '- (none)'}`,
      `## Challenges\n${draft.challenges.trim() || '- (none)'}`,
      `## Next week\n${draft.next.trim() || '- (none)'}`,
      `## Actions\n${
        draft.actions.map((a) => `- [${a.done ? 'x' : ' '}] ${a.text}`).join('\n') || '- (none)'
      }`,
    ].join('\n\n')
    return `${head}\n${body}`
  }, [draft])

  const historyText = useMemo(
    () =>
      store.saved
        .map(
          (r) =>
            `${r.week} — ${r.rating}/10\n  wins: ${r.wins.trim().split('\n')[0] || '—'}\n  next: ${
              r.next.trim().split('\n')[0] || '—'
            }`,
        )
        .join('\n\n'),
    [store.saved],
  )

  return (
    <ToolShell
      inputTitle="This week"
      outputTitle="Review"
      inputAccent="yellow"
      outputAccent="mint"
      input={
        <>
          <TextField
            label="Week"
            htmlFor="wr-week"
            value={draft.week}
            onChange={(value) => updateDraft({ week: value })}
            placeholder="Week of 6 Dec 2026"
          />

          <RangeField
            label="How productive was the week?"
            htmlFor="wr-rating"
            value={draft.rating}
            onChange={(value) => updateDraft({ rating: value })}
            min={1}
            max={10}
            suffix="/10"
          />

          <TextAreaField
            label="Wins"
            htmlFor="wr-wins"
            value={draft.wins}
            onChange={(value) => updateDraft({ wins: value })}
            rows={5}
            placeholder={WEEKLY_REVIEW_PROMPTS.wins.join('\n')}
            hint={WEEKLY_REVIEW_PROMPTS.wins[0]}
          />

          <TextAreaField
            label="Challenges"
            htmlFor="wr-challenges"
            value={draft.challenges}
            onChange={(value) => updateDraft({ challenges: value })}
            rows={5}
            placeholder={WEEKLY_REVIEW_PROMPTS.challenges.join('\n')}
            hint={WEEKLY_REVIEW_PROMPTS.challenges[0]}
          />

          <TextAreaField
            label="Next week"
            htmlFor="wr-next"
            value={draft.next}
            onChange={(value) => updateDraft({ next: value })}
            rows={5}
            placeholder={WEEKLY_REVIEW_PROMPTS.next.join('\n')}
            hint={WEEKLY_REVIEW_PROMPTS.next[0]}
          />

          <div>
            <label className="label" htmlFor="wr-action">
              Action items
            </label>
            <div className="flex gap-2">
              <input
                id="wr-action"
                className="input"
                value={actionText}
                placeholder="Finish the pricing draft"
                onChange={(e) => setActionText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addAction()
                  }
                }}
              />
              <Button variant="primary" onClick={addAction}>
                Add
              </Button>
            </div>
          </div>

          {draft.actions.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {draft.actions.map((action) => (
                <li
                  key={action.id}
                  className="flex items-start gap-2 border-2 border-ink bg-card px-2 py-1.5"
                >
                  <input
                    type="checkbox"
                    checked={action.done}
                    onChange={() => toggleAction(action.id)}
                    aria-label={`Mark "${action.text}" as done`}
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#171717]"
                  />
                  <span
                    className={`min-w-0 flex-1 break-words text-[13px] ${
                      action.done ? 'text-ink-400 line-through' : ''
                    }`}
                  >
                    {action.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAction(action.id)}
                    aria-label={`Delete action "${action.text}"`}
                    className="shrink-0 border-2 border-ink bg-card px-1 font-mono text-[11px] font-bold hover:bg-accent-coral"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={saveReview}>
              Save review
            </Button>
            <Button variant="danger" onClick={clearAll}>
              Reset everything
            </Button>
          </div>

          {error && (
            <ErrorState
              title="Could not save that review"
              message={error}
              onRetry={saveReview}
            />
          )}

          <p className="hint border-2 border-ink-200 bg-paper px-3 py-2">
            Reviews are saved in this browser only (localStorage). Clearing your site data removes
            them.
          </p>
        </>
      }
      output={
        <>
          <StatRow>
            <StatBox label="Actions" value={`${completedActions}/${draft.actions.length}`} tone="yellow" />
            <StatBox label="Rating" value={`${draft.rating}/10`} tone="blue" />
            <StatBox label="Saved reviews" value={store.saved.length} tone="coral" />
            <StatBox label="Average" value={averageRating} tone="mint" />
          </StatRow>

          <section className="border-2 border-ink bg-card">
            <header className="border-b-2 border-ink bg-accent-mint px-3 py-1.5">
              <h3 className="font-display text-xs font-bold uppercase tracking-wide">
                {draft.week}
              </h3>
            </header>
            <div className="flex flex-col gap-3 px-3 py-2">
              <div>
                <h4 className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-600">
                  Wins
                </h4>
                <p className="whitespace-pre-wrap text-[13px]">
                  {draft.wins.trim() || 'Nothing written yet.'}
                </p>
              </div>
              <div>
                <h4 className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-600">
                  Challenges
                </h4>
                <p className="whitespace-pre-wrap text-[13px]">
                  {draft.challenges.trim() || 'Nothing written yet.'}
                </p>
              </div>
              <div>
                <h4 className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-600">
                  Next week
                </h4>
                <p className="whitespace-pre-wrap text-[13px]">
                  {draft.next.trim() || 'Nothing written yet.'}
                </p>
              </div>
              <div>
                <h4 className="font-display text-[11px] font-bold uppercase tracking-wide text-ink-600">
                  Actions
                </h4>
                {draft.actions.length === 0 ? (
                  <p className="text-[13px] text-ink-600">No action items yet.</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {draft.actions.map((action) => (
                      <li key={action.id} className="text-[13px]">
                        {action.done ? '✓' : '○'} {action.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <section className="border-2 border-ink bg-card">
            <header className="border-b-2 border-ink bg-accent-blue px-3 py-1.5">
              <h3 className="font-display text-xs font-bold uppercase tracking-wide">History</h3>
            </header>
            {store.saved.length === 0 ? (
              <div className="px-3 py-4">
                <EmptyState
                  title="No saved reviews"
                  description="Fill in the sections on the left and press Save review to keep it here."
                />
              </div>
            ) : (
              <ul className="flex flex-col gap-2 px-3 py-2">
                {store.saved.map((review) => (
                  <li key={review.id} className="border-2 border-ink bg-card px-2 py-1.5">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="block font-display text-xs font-bold">{review.week}</span>
                        <span className="block font-mono text-[11px] text-ink-600">
                          Rating {review.rating}/10 • {review.actions.length} actions
                        </span>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => loadReview(review)}>
                        Load
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => deleteReview(review.id)}
                        aria-label={`Delete the review for ${review.week}`}
                      >
                        ✕
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {editingId && (
            <p className="hint border-2 border-ink-200 bg-paper px-3 py-2">
              You loaded a saved review into the form. Save it again to add it back to the
              history.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <CopyButton value={exportText} label="Copy review" size="sm" />
            <DownloadButton value={exportText} filename="weekly-review.md" label="Download" size="sm" />
            {store.saved.length > 0 && (
              <DownloadButton
                value={historyText}
                filename="weekly-review-history.md"
                label="Download history"
                size="sm"
              />
            )}
          </div>
        </>
      }
    />
  )
}
