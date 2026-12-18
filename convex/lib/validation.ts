/**
 * Shared rules for the anonymous forms.
 *
 * The feedback and suggestion mutations agree on what counts as a useful
 * message, so the rules live in one place.
 */

/** The shortest message that says something. */
export const MIN_MESSAGE_LENGTH = 5

/** The longest message the backend accepts. */
export const MAX_MESSAGE_LENGTH = 2000

/** The longest a tool name, slug or id may be. */
export const MAX_NAME_LENGTH = 120

/** The kinds of feedback the contact page offers. */
export const FEEDBACK_TYPES = ['bug', 'feature', 'praise', 'other'] as const

export type FeedbackKind = (typeof FEEDBACK_TYPES)[number]

/**
 * Trim a message and check it is worth keeping.
 *
 * Throws an error with a message the contact page can show as it is.
 */
export function cleanMessage(raw: string): string {
  const message = raw.trim()
  if (message.length < MIN_MESSAGE_LENGTH) {
    throw new Error(
      `Please write at least ${MIN_MESSAGE_LENGTH} characters so the message is worth reading.`,
    )
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    throw new Error(`That message is longer than ${MAX_MESSAGE_LENGTH} characters.`)
  }
  return message
}

/** Trim a short label such as a tool name, and check its length. */
export function cleanLabel(raw: string, label: string): string {
  const value = raw.trim()
  if (value.length > MAX_NAME_LENGTH) {
    throw new Error(`That ${label} is longer than ${MAX_NAME_LENGTH} characters.`)
  }
  return value
}

/** Map a feedback type onto one of the known kinds, falling back to `other`. */
export function cleanFeedbackType(raw: string): FeedbackKind {
  return (FEEDBACK_TYPES as readonly string[]).includes(raw)
    ? (raw as FeedbackKind)
    : 'other'
}
