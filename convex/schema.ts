import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

/**
 * The OpenKit catalogue.
 *
 * `tools` and `categories` are a copy of the registry in `src/tools/registry.ts`,
 * pushed into Convex by `npm run seed:convex`. The browser falls back to the
 * bundled registry when no deployment is configured, so the site works either
 * way.
 *
 * `toolFeedback` and `toolSuggestions` hold the anonymous messages people send
 * from the contact page. Nothing else is stored, and there is no account.
 */
export default defineSchema({
  tools: defineTable({
    /** The registry id, which is also the slug. */
    toolId: v.string(),
    name: v.string(),
    slug: v.string(),
    description: v.string(),
    categoryId: v.string(),
    keywords: v.array(v.string()),
    tags: v.array(v.string()),
    aliases: v.array(v.string()),
    featured: v.boolean(),
    popular: v.boolean(),
    status: v.string(),
    processing: v.string(),
    icon: v.string(),
    sortOrder: v.number(),
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index('by_tool_id', ['toolId'])
    .index('by_category', ['categoryId'])
    .index('by_sort', ['sortOrder']),

  categories: defineTable({
    categoryId: v.string(),
    name: v.string(),
    slug: v.string(),
    description: v.string(),
    icon: v.string(),
    accent: v.string(),
    sortOrder: v.number(),
    toolCount: v.number(),
  })
    .index('by_category_id', ['categoryId'])
    .index('by_sort', ['sortOrder']),

  toolFeedback: defineTable({
    /** The slug of the tool the message is about, when the sender named one. */
    toolId: v.optional(v.string()),
    toolName: v.optional(v.string()),
    feedbackType: v.string(),
    message: v.string(),
    createdAt: v.number(),
  }),

  toolSuggestions: defineTable({
    name: v.string(),
    description: v.string(),
    category: v.string(),
    status: v.string(),
    createdAt: v.number(),
  }).index('by_status', ['status']),
})
