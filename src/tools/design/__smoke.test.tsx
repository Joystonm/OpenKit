import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ComponentType } from 'react'
import type { ToolComponentProps, ToolMeta } from '@/types/tool'

import ColorPicker from './color-picker'
import ColorConverter from './color-converter'
import PaletteGenerator from './palette-generator'
import GradientGenerator from './gradient-generator'
import ContrastChecker from './contrast-checker'
import BoxShadow from './box-shadow'
import BorderRadius from './border-radius'
import CssGrid from './css-grid'
import CssFlexbox from './css-flexbox'
import ClipPath from './clip-path'
import TextShadow from './text-shadow'
import CubicBezier from './cubic-bezier'
import ColorMixer from './color-mixer'
import ShadeGenerator from './shade-generator'
import HexToRgba from './hex-to-rgba'

function meta(id: string, Component: ComponentType<ToolComponentProps>): ToolMeta {
  return {
    id,
    name: id,
    slug: id,
    description: 'test',
    categoryId: 'design',
    icon: 'Palette',
    keywords: [],
    tags: [],
    aliases: [],
    featured: false,
    popular: false,
    status: 'live',
    processing: 'local',
    requires: [],
    load: async () => ({ default: Component }),
  }
}

const params = new URLSearchParams()

/** The whole rendered output as one string, for substring checks. */
function text(): string {
  return document.body.textContent ?? ''
}

/** Assert the rendered output contains a fragment. */
function has(fragment: string): void {
  expect(text()).toContain(fragment)
}

describe('design tools', () => {
  it('color picker renders every colour format', () => {
    render(<ColorPicker tool={meta('color-picker', ColorPicker)} params={params} />)
    has('Sample text')
    has('HEX')
    has('HSL')
    has('Contrast')
  })

  it('color converter renders every format', () => {
    render(<ColorConverter tool={meta('color-converter', ColorConverter)} params={params} />)
    has('CMYK')
    has('HWB')
    has('HSV')
    has('royalblue')
  })

  it('palette generator waits for a base colour', () => {
    render(<PaletteGenerator tool={meta('palette-generator', PaletteGenerator)} params={params} />)
    has('Set a base colour and press Generate.')
  })

  it('gradient generator produces a linear gradient', () => {
    render(<GradientGenerator tool={meta('gradient-generator', GradientGenerator)} params={params} />)
    has('linear-gradient')
    has('background:')
  })

  it('contrast checker lists the WCAG criteria', () => {
    render(<ContrastChecker tool={meta('contrast-checker', ContrastChecker)} params={params} />)
    has('Normal text')
    has('UI component & graphic')
    has('Pass')
  })

  it('box shadow generator builds layered shadows', () => {
    render(<BoxShadow tool={meta('box-shadow-generator', BoxShadow)} params={params} />)
    has('box-shadow:')
    has('Inset')
  })

  it('border radius generator uses the shorthand when corners match', () => {
    render(<BorderRadius tool={meta('border-radius-generator', BorderRadius)} params={params} />)
    has('border-radius: 12px')
    has('one-value shorthand')
  })

  it('css grid generator builds a grid', () => {
    render(<CssGrid tool={meta('css-grid-generator', CssGrid)} params={params} />)
    has('display: grid')
    has('grid-template-columns: repeat(3, 1fr)')
  })

  it('css flexbox generator builds a flex container', () => {
    render(<CssFlexbox tool={meta('css-flexbox-generator', CssFlexbox)} params={params} />)
    has('display: flex')
    has('flex-direction: row')
  })

  it('clip path generator outputs a polygon', () => {
    render(<ClipPath tool={meta('css-clip-path-generator', ClipPath)} params={params} />)
    has('clip-path: polygon(')
    has('Arrow')
  })

  it('text shadow generator outputs a text-shadow', () => {
    render(<TextShadow tool={meta('text-shadow-generator', TextShadow)} params={params} />)
    has('text-shadow:')
    has('Neo Brutalism')
  })

  it('cubic bezier generator outputs a timing function', () => {
    render(<CubicBezier tool={meta('cubic-bezier-generator', CubicBezier)} params={params} />)
    has('cubic-bezier(')
    has('transition-timing-function')
  })

  it('color mixer mixes two colours', () => {
    render(<ColorMixer tool={meta('color-mixer', ColorMixer)} params={params} />)
    has('Mixed')
    has('Blend mode')
  })

  it('shade generator builds the full scale', () => {
    render(<ShadeGenerator tool={meta('shade-generator', ShadeGenerator)} params={params} />)
    has('--brand-50')
    has('--brand-950')
  })

  it('hex to rgba converter emits rgba and hsla', () => {
    render(<HexToRgba tool={meta('hex-to-rgba-converter', HexToRgba)} params={params} />)
    has('rgba(')
    has('hsla(')
  })
})
