import { mutation } from './_generated/server'
import { v } from 'convex/values'

/**
 * Pushing the registry into Convex.
 *
 * These mutations are the only way to change the published catalogue, and
 * they refuse to run without the deployment's `CONVEX_SEED_KEY`. The key is
 * set on the deployment, never in the browser, so the public app cannot
 * rewrite the catalogue.
 */

/** The shape of one tool row in the catalogue. */
const toolValidator = v.object({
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

/** The shape of one category row in the catalogue. */
const categoryValidator = v.object({
  categoryId: v.string(),
  name: v.string(),
  slug: v.string(),
  description: v.string(),
  icon: v.string(),
  accent: v.string(),
  sortOrder: v.number(),
  toolCount: v.number(),
})

/**
 * Check the seed key against the deployment's own key.
 *
 * When the deployment has no key set the mutations refuse to run at all,
 * rather than accepting any caller.
 */
function requireSeedKey(seedKey: string): void {
  const expected = process.env.CONVEX_SEED_KEY
  if (!expected) {
    throw new Error('This deployment has no CONVEX_SEED_KEY, so the catalogue cannot be seeded.')
  }
  if (seedKey !== expected) {
    throw new Error('The seed key is not correct for this deployment.')
  }
}

/**
 * Write a batch of tools.
 *
 * Rows are matched on their tool id, so running the seed again updates the
 * tools that changed instead of filling the table with copies.
 */
export const replaceTools = mutation({
  args: {
    seedKey: v.string(),
    tools: v.array(toolValidator),
  },
  handler: async (ctx, args) => {
    requireSeedKey(args.seedKey)

    let written = 0
    for (const tool of args.tools) {
      const existing = await ctx.db
        .query('tools')
        .withIndex('by_tool_id', (q) => q.eq('toolId', tool.toolId))
        .unique()

      if (existing) {
        await ctx.db.patch(existing._id, tool)
      } else {
        await ctx.db.insert('tools', tool)
      }
      written += 1
    }

    return { written }
  },
})

/** Write a batch of categories, matched on their category id. */
export const replaceCategories = mutation({
  args: {
    seedKey: v.string(),
    categories: v.array(categoryValidator),
  },
  handler: async (ctx, args) => {
    requireSeedKey(args.seedKey)

    let written = 0
    for (const category of args.categories) {
      const existing = await ctx.db
        .query('categories')
        .withIndex('by_category_id', (q) => q.eq('categoryId', category.categoryId))
        .unique()

      if (existing) {
        await ctx.db.patch(existing._id, category)
      } else {
        await ctx.db.insert('categories', category)
      }
      written += 1
    }

    return { written }
  },
})

/**
 * Remove the tools that are no longer in the registry.
 *
 * Called once at the end of a seed with the full list of ids that should
 * stay, so a tool removed from the registry also disappears from the
 * published catalogue.
 */
export const pruneTools = mutation({
  args: {
    seedKey: v.string(),
    keepToolIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    requireSeedKey(args.seedKey)

    const keep = new Set(args.keepToolIds)
    const rows = await ctx.db.query('tools').collect()

    let removed = 0
    for (const row of rows) {
      if (keep.has(row.toolId)) continue
      await ctx.db.delete(row._id)
      removed += 1
    }

    return { removed, kept: keep.size }
  },
})
