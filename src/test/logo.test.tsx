import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Logo, LogoMark } from '@/components/layout/Logo'
import { LOGO_MARK_PATH } from '@/components/layout/logo-mark'

/**
 * The logo appears in four places: the nav lockup, the footer mark, the
 * favicon and the Open Graph image. They are drawn by hand, so these checks
 * make sure a change to one of them does not quietly leave the others showing
 * an older shape.
 *
 * All four carry the identical path data, so the check is a plain string
 * comparison rather than a shape heuristic.
 */

function read(path: string): string {
  return readFileSync(path, 'utf8')
}

describe('the logo', () => {
  it('draws the K in the app mark', () => {
    const { container } = render(
      <MemoryRouter>
        <LogoMark />
      </MemoryRouter>,
    )

    const paths = container.querySelectorAll('path')
    expect(paths).toHaveLength(1)
    expect(paths[0].getAttribute('d')).toBe(LOGO_MARK_PATH)
  })

  it('draws the same mark in the favicon', () => {
    expect(read('public/icon.svg')).toContain(LOGO_MARK_PATH)
  })

  it('draws the same mark in the inline favicon', () => {
    const html = read('index.html')
    const match = html.match(/data:image\/svg\+xml,([^"]+)/)
    expect(match).not.toBeNull()

    expect(decodeURIComponent(match![1])).toContain(LOGO_MARK_PATH)
  })

  it('draws the same mark in the Open Graph image', () => {
    expect(read('public/og-default.svg')).toContain(LOGO_MARK_PATH)
  })

  it('keeps the mark square and hard-edged', () => {
    // The identity is built on hard edges, so nothing in the mark is rounded.
    expect(read('public/icon.svg')).not.toMatch(/rx=/)
    expect(read('public/og-default.svg')).not.toMatch(/rx=/)
  })

  it('links home with an accessible name', () => {
    render(
      <MemoryRouter>
        <Logo />
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: 'OpenKit home' })
    expect(link.getAttribute('href')).toBe('/')
    expect(link.textContent).toContain('OpenKit')
  })
})
