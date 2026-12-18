/**
 * The public API the pages use.
 *
 * Everything here goes through the Convex deployment: the browser never talks
 * to the database directly and never sees a credential. The function paths
 * match the modules in `convex/`.
 */

import { ConvexError, convexMutation } from './convex'

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export type FeedbackType = 'bug' | 'feature' | 'praise' | 'other'

export interface FeedbackPayload {
  toolId: string
  toolName?: string
  feedbackType: FeedbackType
  message: string
}

export interface SuggestionPayload {
  name: string
  description: string
  category: string
}

/** Run a Convex mutation and report its failures as an `ApiError`. */
async function run<T>(path: string, args: Record<string, unknown>): Promise<T> {
  try {
    return await convexMutation<T>(path, args)
  } catch (error) {
    if (error instanceof ConvexError) {
      throw new ApiError(error.message, error.status)
    }
    throw new ApiError('Something went wrong. Please try again in a moment.', 0)
  }
}

/** Send anonymous feedback about a tool. */
export function submitFeedback(payload: FeedbackPayload) {
  const args: Record<string, unknown> = {
    feedbackType: payload.feedbackType,
    message: payload.message,
  }
  if (payload.toolId) args.toolId = payload.toolId
  if (payload.toolName) args.toolName = payload.toolName

  return run<{ ok: boolean }>('feedback:submit', args)
}

/** Suggest a new tool. */
export function submitSuggestion(payload: SuggestionPayload) {
  return run<{ ok: boolean }>('suggestions:submit', {
    name: payload.name,
    description: payload.description,
    category: payload.category,
  })
}
