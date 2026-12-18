import { query } from './_generated/server'

/**
 * The tool categories, with the number of tools in each one.
 *
 * The counts come from the seeded catalogue, so they always match the tools
 * that are actually published.
 */
export const listCategories = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query('categories')
      .withIndex('by_sort')
      .collect()

    return rows.map((row) => ({
      id: row.categoryId,
      name: row.name,
      slug: row.slug,
      description: row.description,
      icon: row.icon,
      accent: row.accent,
      sortOrder: row.sortOrder,
      toolCount: row.toolCount,
    }))
  },
})
