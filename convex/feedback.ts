import { mutation } from './_generated/server'
import { v } from 'convex/values'
import { cleanFeedbackType, cleanLabel, cleanMessage } from './lib/validation'

/**
 * Store anonymous feedback about a tool.
 *
 * There is no account and nothing identifies the sender: no email address, no
 * IP address and no user id are stored with the message.
 */
export const submit = mutation({
  args: {
    /** The slug of the tool, when the sender named one. */
    toolId: v.optional(v.string()),
    /** The name of the tool, when the sender named one. */
    toolName: v.optional(v.string()),
    feedbackType: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const message = cleanMessage(args.message)
    const toolId = cleanLabel(args.toolId ?? '', 'tool name')
    const toolName = cleanLabel(args.toolName ?? '', 'tool name')

    await ctx.db.insert('toolFeedback', {
      feedbackType: cleanFeedbackType(args.feedbackType),
      message,
      createdAt: Date.now(),
      ...(toolId === '' ? {} : { toolId }),
      ...(toolName === '' ? {} : { toolName }),
    })

    return { ok: true }
  },
})
