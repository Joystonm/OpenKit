import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ToolCard } from './ToolCard'
import { TOOLS_BY_SLUG } from '@/tools/registry'

function renderCard(slug: string) {
  const tool = TOOLS_BY_SLUG[slug]
  return render(
    <MemoryRouter>
      <ToolCard tool={tool} />
    </MemoryRouter>,
  )
}

describe('ToolCard', () => {
  it('shows the tool name and links to its route', () => {
    renderCard('word-counter')

    const heading = screen.getByRole('heading', { name: /word counter/i })
    expect(heading).toBeInTheDocument()

    const link = heading.querySelector('a')
    expect(link).toHaveAttribute('href', '/tools/word-counter')
  })

  it('shows the description', () => {
    renderCard('word-counter')
    expect(screen.getByText(/count words, characters, sentences/i)).toBeInTheDocument()
  })

  it('toggles the favourite state', async () => {
    const user = userEvent.setup()
    renderCard('word-counter')

    const button = screen.getByRole('button', { name: /add word counter to favourites/i })
    expect(button).toHaveAttribute('aria-pressed', 'false')

    await user.click(button)
    expect(button).toHaveAttribute('aria-pressed', 'true')
  })
})
