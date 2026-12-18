import { query } from './_generated/server'
import { v } from 'convex/values'

/**
 * The tool catalogue.
 *
 * The rows are a copy of the registry, pushed by `npm run seed:convex`. The
 * browser falls back to the bundled registry when this query cannot be
 * reached, so the catalogue is never empty.
 */
export const listTools = query({
  args: {
    /** Restrict the list to one category id. */
    category: v.optional(v.string()),
    /** Return only the tools marked as featured. */
    featuredOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const category = args.category
    const rows = category
      ? await ctx.db
          .query('tools')
          .withIndex('by_category', (q) => q.eq('categoryId', category))
          .collect()
      : await ctx.db
          .query('tools')
          .withIndex('by_sort')
          .collect()

    const tools = rows
      .filter((row) => (args.featuredOnly ? row.featured : true))
      .map((row) => ({
        id: row.toolId,
        name: row.name,
        slug: row.slug,
        description: row.description,
        categoryId: row.categoryId,
        keywords: row.keywords,
        tags: row.tags,
        aliases: row.aliases,
        featured: row.featured,
        popular: row.popular,
        status: row.status,
        processing: row.processing,
        icon: row.icon,
        sortOrder: row.sortOrder,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      }))

    return tools
  },
})
