import { defineTools } from '../../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Wave-two converter tools.
 *
 * Ten focused converters for everyday questions: kitchen measures, transfer
 * times, oven temperatures, angles, fuel economy, type sizes, battery
 * capacity, network speeds, paper sizes and tiling.
 *
 * Every conversion uses documented factors held in `./lib.ts`, so the numbers
 * can be checked by hand. Nothing here talks to the network.
 */
export const w2ConverterTools: ToolMeta[] = defineTools([
  {
    id: 'conv-cooking-volume-converter',
    name: 'Cooking Volume Converter',
    slug: 'conv-cooking-volume-converter',
    description:
      'Convert cooking volumes between cups, tablespoons, teaspoons, millilitres, litres, fluid ounces, pints and quarts.',
    categoryId: 'converters',
    icon: 'Droplet',
    keywords: ['cups', 'tablespoons', 'teaspoons', 'fluid ounces', 'pints', 'recipe'],
    tags: ['converters', 'volume', 'cooking'],
    aliases: [
      'convert ounces to cups',
      'how many tablespoons in a cup',
      'how many ml in a cup',
      'cups to millilitres',
    ],
    featured: false,
    popular: true,
    load: () => import('./cooking-volume'),
  },
  {
    id: 'conv-download-time-calculator',
    name: 'Download Time Calculator',
    slug: 'conv-download-time-calculator',
    description:
      'Calculate how long a file takes to download or upload at a given bandwidth, including protocol overhead and setup.',
    categoryId: 'converters',
    icon: 'Download',
    keywords: ['bandwidth', 'transfer time', 'mbps', 'file size', 'upload'],
    tags: ['converters', 'network', 'time'],
    aliases: [
      'how long will a 1gb file download',
      'calculate download time',
      'how long to upload a file',
      'file transfer time calculator',
    ],
    featured: false,
    popular: false,
    load: () => import('./download-time'),
  },
  {
    id: 'conv-oven-temperature-converter',
    name: 'Oven Temperature Converter',
    slug: 'conv-oven-temperature-converter',
    description:
      'Convert oven temperatures between Celsius, Fahrenheit, gas marks and fan-oven settings for common oven temperatures.',
    categoryId: 'converters',
    icon: 'Sun',
    keywords: ['gas mark', 'fan oven', 'baking', 'celsius', 'fahrenheit', 'roasting'],
    tags: ['converters', 'temperature', 'cooking'],
    aliases: [
      'convert fahrenheit to celsius for the oven',
      'gas mark to celsius',
      'fan oven temperature',
      'oven temperature chart',
    ],
    featured: false,
    popular: false,
    load: () => import('./oven-temperature'),
  },
  {
    id: 'conv-angle-converter',
    name: 'Angle Converter',
    slug: 'conv-angle-converter',
    description:
      'Convert angles between degrees, radians, gradians, turns, arcminutes, arcseconds and milliradians.',
    categoryId: 'converters',
    icon: 'Triangle',
    keywords: ['degrees', 'radians', 'gradians', 'arcminutes', 'turns', 'bearing'],
    tags: ['converters', 'angle', 'units'],
    aliases: [
      'convert degrees to radians',
      'radians to degrees',
      'convert radians to degrees',
      'turns to degrees',
    ],
    featured: false,
    popular: false,
    load: () => import('./angle'),
  },
  {
    id: 'conv-fuel-efficiency-converter',
    name: 'Fuel Efficiency Converter',
    slug: 'conv-fuel-efficiency-converter',
    description:
      'Convert fuel economy between US and UK miles per gallon, litres per 100 kilometres and kilometres per litre.',
    categoryId: 'converters',
    icon: 'Gauge',
    keywords: ['mpg', 'litres per 100km', 'km per litre', 'fuel consumption', 'economy'],
    tags: ['converters', 'fuel', 'units'],
    aliases: [
      'convert mpg to l per 100km',
      'mpg to km/l',
      'fuel consumption converter',
      'convert mpg uk to mpg us',
    ],
    featured: false,
    popular: true,
    load: () => import('./fuel-efficiency'),
  },
  {
    id: 'conv-typography-unit-converter',
    name: 'Typography Unit Converter',
    slug: 'conv-typography-unit-converter',
    description:
      'Convert typography units between px, pt, pc, em, rem, in, cm and mm, showing the 96dpi and 72dpi assumptions.',
    categoryId: 'converters',
    icon: 'Baseline',
    keywords: ['font size', 'pixels', 'points', 'picas', 'em', 'rem', 'print'],
    tags: ['converters', 'typography', 'units'],
    aliases: [
      'convert px to pt',
      'pt to px',
      'font size units converter',
      'convert pixels to inches for print',
    ],
    featured: false,
    popular: false,
    load: () => import('./typography'),
  },
  {
    id: 'conv-battery-capacity-converter',
    name: 'Battery Capacity Converter',
    slug: 'conv-battery-capacity-converter',
    description:
      'Convert battery capacity between watt-hours, amp-hours and milliamp-hours, and estimate runtime for a given wattage.',
    categoryId: 'converters',
    icon: 'Zap',
    keywords: ['mah', 'amp hours', 'watt hours', 'runtime', 'power draw'],
    tags: ['converters', 'battery', 'units'],
    aliases: [
      'how long will a battery last',
      'convert mah to wh',
      'battery runtime calculator',
      'mah to ah',
    ],
    featured: false,
    popular: false,
    load: () => import('./battery'),
  },
  {
    id: 'conv-data-rate-converter',
    name: 'Data Rate Converter',
    slug: 'conv-data-rate-converter',
    description:
      'Convert data rates between bit/s, kilobit/s, megabit/s, gigabit/s and their bytes-per-second equivalents.',
    categoryId: 'converters',
    icon: 'Activity',
    keywords: ['mbps', 'gbps', 'bytes per second', 'throughput', 'bandwidth'],
    tags: ['converters', 'network', 'data'],
    aliases: [
      'convert mbps to mb per second',
      'bits to bytes per second',
      'convert gbps to mbps',
      'data rate converter',
    ],
    featured: false,
    popular: false,
    load: () => import('./data-rate'),
  },
  {
    id: 'conv-paper-size-converter',
    name: 'Paper Size Converter',
    slug: 'conv-paper-size-converter',
    description:
      'Compare paper sizes A0 to A6, B4, B5, Letter, Legal, Tabloid and Folio in millimetres, inches and area.',
    categoryId: 'converters',
    icon: 'FileText',
    keywords: ['a4', 'letter', 'legal', 'tabloid', 'iso 216', 'paper dimensions'],
    tags: ['converters', 'paper', 'dimensions'],
    aliases: [
      'a4 size in inches',
      'letter size in mm',
      'compare paper sizes',
      'a3 size in inches',
    ],
    featured: false,
    popular: false,
    load: () => import('./paper-size'),
  },
  {
    id: 'conv-tile-calculator',
    name: 'Tile Calculator',
    slug: 'conv-tile-calculator',
    description:
      'Calculate how many tiles a floor or wall needs from its area, tile size, grout width and a waste allowance.',
    categoryId: 'converters',
    icon: 'Grid3x3',
    keywords: ['tiles', 'grout', 'boxes', 'waste', 'floor area'],
    tags: ['converters', 'tiles', 'calculations'],
    aliases: [
      'how many tiles do i need',
      'tile calculator',
      'tiles needed for a floor',
      'calculate tiles for a bathroom',
    ],
    featured: false,
    popular: false,
    load: () => import('./tile-calculator'),
  },
])
