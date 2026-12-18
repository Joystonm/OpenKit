import { defineTools } from '../../define'
import type { ToolMeta } from '@/types/tool'

/**
 * The wave-two design group.
 *
 * Ten tools that cover the parts of design work that are arithmetic rather
 * than taste: spacing and type scales, contrast and colour-vision checks,
 * clearspace, icon grids, card specs, fluid type, device frames and font
 * pairings. Everything runs locally in the browser.
 */
export const w2DesignTools: ToolMeta[] = defineTools([
  {
    id: 'design-spacing-scale-generator',
    name: 'Spacing Scale Generator',
    slug: 'design-spacing-scale-generator',
    description:
      'Build a spacing scale from a base unit with px and rem values, a visual ruler and matching CSS custom properties.',
    categoryId: 'design',
    icon: 'Ruler',
    keywords: ['spacing', 'ramp', 'tokens', 'padding', 'gap', 'rem', 'ruler'],
    tags: ['design', 'layout', 'tokens'],
    aliases: [
      'make a spacing scale',
      'generate a spacing ramp',
      'convert spacing to rem',
      'build a spacing token scale',
    ],
    featured: false,
    popular: true,
    load: () => import('./spacing-scale'),
  },
  {
    id: 'design-type-scale-generator',
    name: 'Type Scale Generator',
    slug: 'design-type-scale-generator',
    description:
      'Generate a modular type scale from a base size and ratio, with heading and body sizes plus the matching CSS.',
    categoryId: 'design',
    icon: 'Baseline',
    keywords: ['type', 'typography', 'scale', 'ratio', 'modular', 'font size', 'hierarchy'],
    tags: ['design', 'typography', 'tokens'],
    aliases: [
      'make a type scale',
      'generate a modular scale for fonts',
      'pick a type scale ratio',
      'build a font size ramp',
    ],
    featured: false,
    popular: false,
    load: () => import('./type-scale'),
  },
  {
    id: 'design-color-blindness-simulator',
    name: 'Colour Blindness Simulator',
    slug: 'design-color-blindness-simulator',
    description:
      'Simulate protanopia, deuteranopia and tritanopia on swatches or an uploaded image using the LMS colour matrices.',
    categoryId: 'design',
    icon: 'Eye',
    keywords: ['colour blindness', 'protanopia', 'deuteranopia', 'tritanopia', 'accessibility', 'cvd'],
    tags: ['design', 'accessibility', 'colour'],
    aliases: [
      'simulate colour blindness',
      'check my palette for colorblind users',
      'preview protanopia and deuteranopia',
      'test an image for colour vision deficiency',
    ],
    featured: false,
    popular: false,
    load: () => import('./colorblind'),
  },
  {
    id: 'design-logo-clearspace-planner',
    name: 'Logo Clearspace Planner',
    slug: 'design-logo-clearspace-planner',
    description:
      'Plan the clearspace, minimum size and safe-area rules for a logo from its height and the unit you measure in.',
    categoryId: 'design',
    icon: 'Crop',
    keywords: ['clearspace', 'logo', 'safe area', 'minimum size', 'brand', 'x-height'],
    tags: ['design', 'branding', 'logo'],
    aliases: [
      'work out logo clearspace',
      'how much space around a logo',
      'set a minimum logo size',
      'make a logo safe area rule',
    ],
    featured: false,
    popular: false,
    load: () => import('./logo-clearspace'),
  },
  {
    id: 'design-icon-grid-builder',
    name: 'Icon Grid Builder',
    slug: 'design-icon-grid-builder',
    description:
      'Snap icons to a 16, 24, 32 or 48px grid, with the optical centring offset for common shapes and the SVG viewBox to use.',
    categoryId: 'design',
    icon: 'Grid2x2',
    keywords: ['icon', 'grid', 'pixel grid', 'viewbox', 'keyline', 'optical alignment'],
    tags: ['design', 'icons', 'grid'],
    aliases: [
      'align icons to a pixel grid',
      'what viewBox should my icon use',
      'optically centre an icon',
      'build an icon keyline',
    ],
    featured: false,
    popular: false,
    load: () => import('./icon-grid'),
  },
  {
    id: 'design-card-layout-spec-generator',
    name: 'Card Layout Spec Generator',
    slug: 'design-card-layout-spec-generator',
    description:
      "Specify a card component's padding, radius, border and shadow, and copy the exact CSS for it.",
    categoryId: 'design',
    icon: 'LayoutGrid',
    keywords: ['card', 'padding', 'radius', 'shadow', 'border', 'component spec', 'css'],
    tags: ['design', 'components', 'css'],
    aliases: [
      'spec out a card component',
      'what padding should a card use',
      'generate card css',
      'make a card style guide',
    ],
    featured: false,
    popular: false,
    load: () => import('./card-spec'),
  },
  {
    id: 'design-css-clamp-generator',
    name: 'CSS Clamp Generator',
    slug: 'design-css-clamp-generator',
    description:
      'Build a fluid clamp() between a minimum and maximum size across a viewport range, with the CSS and resolved sizes.',
    categoryId: 'design',
    icon: 'ArrowUpDown',
    keywords: ['clamp', 'fluid', 'responsive', 'viewport', 'typography', 'css'],
    tags: ['design', 'css', 'responsive'],
    aliases: [
      'make a fluid clamp value',
      'fluid type between two sizes',
      'responsive font size css',
      'calculate a clamp function',
    ],
    featured: false,
    popular: false,
    load: () => import('./clamp-generator'),
  },
  {
    id: 'design-contrast-ratio-matrix',
    name: 'Contrast Ratio Matrix',
    slug: 'design-contrast-ratio-matrix',
    description:
      'Compare every pair in a palette and flag each one that falls below the WCAG AA and AA-large contrast thresholds.',
    categoryId: 'design',
    icon: 'Table2',
    keywords: ['contrast', 'wcag', 'accessibility', 'palette', 'ratio', 'aa'],
    tags: ['design', 'accessibility', 'colour'],
    aliases: [
      'check my colour palette contrast',
      'which colours fail wcag aa',
      'make a contrast matrix',
      'pairwise contrast ratios',
    ],
    featured: false,
    popular: true,
    load: () => import('./contrast-matrix'),
  },
  {
    id: 'design-mockup-frame-generator',
    name: 'Mockup Frame Generator',
    slug: 'design-mockup-frame-generator',
    description:
      'Generate CSS device frames for phone, tablet and browser windows, with your own frame colour, radius and shadow.',
    categoryId: 'design',
    icon: 'Monitor',
    keywords: ['device frame', 'mockup', 'phone', 'tablet', 'browser', 'bezel', 'css'],
    tags: ['design', 'mockup', 'css'],
    aliases: [
      'make a device mockup frame',
      'wrap my screenshot in a phone frame',
      'browser window frame css',
      'add a bezel around a mockup',
    ],
    featured: false,
    popular: false,
    load: () => import('./mockup-frame'),
  },
  {
    id: 'design-font-pairing-checker',
    name: 'Font Pairing Checker',
    slug: 'design-font-pairing-checker',
    description:
      'Check serif, sans-serif and monospace pairings for a use case, with sample text rendered in system fonts.',
    categoryId: 'design',
    icon: 'Languages',
    keywords: ['font', 'pairing', 'typography', 'serif', 'sans-serif', 'monospace', 'x-height'],
    tags: ['design', 'typography'],
    aliases: [
      'pair these two fonts',
      'which fonts go together',
      'suggest a font pairing',
      'check my font combination',
    ],
    featured: false,
    popular: false,
    load: () => import('./font-pairing'),
  },
])
