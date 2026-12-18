import { describe, expect, it } from 'vitest'
import { ICONS } from '@/components/icons'

import { financeTools } from './index'
import { mathTools } from '@/tools/math/index'
import { educationTools } from '@/tools/education/index'

const groups = [
  { categoryId: 'finance', tools: financeTools },
  { categoryId: 'math', tools: mathTools },
  { categoryId: 'education', tools: educationTools },
] as const

const all = groups.flatMap((group) => group.tools)

describe('registry entries for finance, math and education', () => {
  it('has the expected number of tools', () => {
    expect(financeTools).toHaveLength(13)
    expect(mathTools).toHaveLength(25)
    expect(educationTools).toHaveLength(16)
    expect(all).toHaveLength(54)
  })

  it('uses unique ids and slugs', () => {
    const ids = new Set(all.map((tool) => tool.id))
    const slugs = new Set(all.map((tool) => tool.slug))
    expect(ids.size).toBe(all.length)
    expect(slugs.size).toBe(all.length)
  })

  it('gives every tool the right category', () => {
    for (const group of groups) {
      for (const tool of group.tools) {
        expect(tool.categoryId).toBe(group.categoryId)
      }
    }
  })

  it('uses a registered icon for every tool', () => {
    for (const tool of all) {
      expect(ICONS[tool.icon], `icon "${tool.icon}" for ${tool.id}`).toBeDefined()
    }
  })

  it('keeps descriptions short and copy meaningful', () => {
    for (const tool of all) {
      expect(tool.description.length, tool.id).toBeGreaterThan(20)
      expect(tool.description.length, tool.id).toBeLessThanOrEqual(160)
      expect(tool.keywords.length, tool.id).toBeGreaterThan(0)
      expect(tool.aliases.length, tool.id).toBeGreaterThan(0)
      expect(tool.name.length, tool.id).toBeGreaterThan(2)
    }
  })

  it('loads a module whose default export accepts ToolComponentProps', async () => {
    for (const tool of all) {
      const module = await tool.load()
      expect(typeof module.default, tool.id).toBe('function')
    }
  }, 30_000)
})
