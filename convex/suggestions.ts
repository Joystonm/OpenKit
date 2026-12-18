import { mutation } from './_generated/server'
import { v } from 'convex/values'
import { cleanLabel, cleanMessage } from './lib/validation'

/** The states a suggestion moves through once someone has read it. */
export const SUGGESTION_STATUSES = ['pending', 'reviewing', 'accepted', 'rejected'] as const

/**
 * Store a suggested tool.
 *
 * The suggestion starts as `pending` and is reviewed by hand. No account is
 * needed and nothing identifies the sender.
 */
export const submit = mutation({
  args: {
    name: v.string(),
    description: v.string(),
    category: v.string(),
  },
  handler: async (ctx, args) => {
    const name = cleanLabel(args.name, 'tool name')
    if (name === '') {
      throw new Error('Please give the tool a name.')
    }

    const description = cleanMessage(args.description)
    const category = cleanLabel(args.category, 'category') || 'utilities'

    await ctx.db.insert('toolSuggestions', {
      name,
      description,
      category,
      status: 'pending',
      createdAt: Date.now(),
    })

    return { ok: true }
  },
})
