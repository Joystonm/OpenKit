import { defineTools } from '../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Converter tools.
 *
 * The eleven unit converters share one implementation module that branches on
 * `tool.id`, so the category costs a single lazy chunk. Every conversion uses
 * exact factors — nothing is rounded behind the scenes.
 */
export const converterTools: ToolMeta[] = defineTools([
  {
    id: 'length-converter',
    name: 'Length Converter',
    slug: 'length-converter',
    description:
      'Convert lengths between metric and imperial units, including exact inch, foot, yard and mile factors.',
    categoryId: 'converters',
    icon: 'Ruler',
    keywords: ['metres', 'feet', 'inches', 'miles', 'distance', 'metric'],
    tags: ['converters', 'length', 'units'],
    aliases: [
      'how many feet in a metre',
      'convert 10 km to miles',
      'change inches into centimetres',
    ],
    featured: true,
    popular: true,
    load: () => import('./category-converter'),
  },
  {
    id: 'weight-converter',
    name: 'Weight Converter',
    slug: 'weight-converter',
    description:
      'Convert weights between kilograms, pounds, ounces, stones and tonnes using exact conversion factors.',
    categoryId: 'converters',
    icon: 'Scale',
    keywords: ['mass', 'pounds', 'kilograms', 'ounces', 'stone', 'tonnes'],
    tags: ['converters', 'weight', 'units'],
    aliases: [
      'convert 70 kg to pounds',
      'how many ounces are in a kilo',
      'change pounds into kilograms',
    ],
    popular: true,
    load: () => import('./category-converter'),
  },
  {
    id: 'temperature-converter',
    name: 'Temperature Converter',
    slug: 'temperature-converter',
    description:
      'Convert temperatures between Celsius, Fahrenheit, Kelvin, Rankine and Réaumur with exact formulas.',
    categoryId: 'converters',
    icon: 'Sun',
    keywords: ['celsius', 'fahrenheit', 'kelvin', 'degrees', 'weather'],
    tags: ['converters', 'temperature', 'units'],
    aliases: [
      'what is 100 celsius in fahrenheit',
      'convert fahrenheit to celsius',
      'change a temperature reading',
    ],
    featured: true,
    popular: true,
    load: () => import('./category-converter'),
  },
  {
    id: 'volume-converter',
    name: 'Volume Converter',
    slug: 'volume-converter',
    description:
      'Convert volumes between litres, gallons, pints, fluid ounces, cups and cubic units.',
    categoryId: 'converters',
    icon: 'Droplet',
    keywords: ['litres', 'gallons', 'pints', 'fluid ounces', 'capacity'],
    tags: ['converters', 'volume', 'units'],
    aliases: [
      'how many gallons in 10 litres',
      'convert pints to millilitres',
      'change a recipe volume',
    ],
    popular: true,
    load: () => import('./category-converter'),
  },
  {
    id: 'speed-converter',
    name: 'Speed Converter',
    slug: 'speed-converter',
    description:
      'Convert speeds between metres per second, kilometres per hour, miles per hour, knots and mach.',
    categoryId: 'converters',
    icon: 'TrendingUp',
    keywords: ['kmh', 'mph', 'knots', 'meters per second', 'velocity'],
    tags: ['converters', 'speed', 'units'],
    aliases: [
      'convert 60 mph to kmh',
      'how fast is 100 km per hour in mph',
      'change a speed unit',
    ],
    load: () => import('./category-converter'),
  },
  {
    id: 'data-size-converter',
    name: 'Data Size Converter',
    slug: 'data-size-converter',
    description:
      'Convert data sizes between bytes, kilobytes, megabytes and gigabytes, with both decimal and binary units.',
    categoryId: 'converters',
    icon: 'Database',
    keywords: ['mb', 'gb', 'kib', 'bytes', 'binary', 'megabytes'],
    tags: ['converters', 'data', 'storage'],
    aliases: [
      'convert 500 mb to gb',
      'how many bytes in a megabyte',
      'change file size units',
    ],
    featured: true,
    load: () => import('./category-converter'),
  },
  {
    id: 'time-duration-converter',
    name: 'Time Duration Converter',
    slug: 'time-duration-converter',
    description:
      'Convert durations between seconds, minutes, hours, days, weeks, months and years.',
    categoryId: 'converters',
    icon: 'Hourglass',
    keywords: ['elapsed', 'hours', 'minutes', 'seconds', 'weeks'],
    tags: ['converters', 'time', 'duration'],
    aliases: [
      'how many seconds in 90 minutes',
      'convert 2 hours into minutes',
      'change a duration unit',
    ],
    load: () => import('./category-converter'),
  },
  {
    id: 'area-converter',
    name: 'Area Converter',
    slug: 'area-converter',
    description:
      'Convert areas between square metres, square feet, acres, hectares and square kilometres.',
    categoryId: 'converters',
    icon: 'LayoutGrid',
    keywords: ['square feet', 'acres', 'hectares', 'square metres', 'surface'],
    tags: ['converters', 'area', 'units'],
    aliases: [
      'how many square feet in an acre',
      'convert hectares to acres',
      'change an area measurement',
    ],
    load: () => import('./category-converter'),
  },
  {
    id: 'pressure-converter',
    name: 'Pressure Converter',
    slug: 'pressure-converter',
    description:
      'Convert pressures between pascals, bar, atmospheres, psi, torr and millimetres of mercury.',
    categoryId: 'converters',
    icon: 'Gauge',
    keywords: ['psi', 'bar', 'pascal', 'atmospheres', 'torr'],
    tags: ['converters', 'pressure', 'units'],
    aliases: [
      'convert 100 psi to bar',
      'change atmospheres to pascals',
      'tyre pressure units',
    ],
    load: () => import('./category-converter'),
  },
  {
    id: 'energy-converter',
    name: 'Energy Converter',
    slug: 'energy-converter',
    description:
      'Convert energy between joules, kilojoules, calories, watt hours, BTU and electronvolts.',
    categoryId: 'converters',
    icon: 'Zap',
    keywords: ['joules', 'calories', 'kwh', 'btu', 'watt hours'],
    tags: ['converters', 'energy', 'units'],
    aliases: [
      'how many calories in a kilojoule',
      'convert kwh to joules',
      'change an energy unit',
    ],
    load: () => import('./category-converter'),
  },
  {
    id: 'frequency-converter',
    name: 'Frequency Converter',
    slug: 'frequency-converter',
    description:
      'Convert frequencies between hertz, kilohertz, megahertz, gigahertz and revolutions per minute.',
    categoryId: 'converters',
    icon: 'Radio',
    keywords: ['hertz', 'mhz', 'ghz', 'rpm', 'oscillator'],
    tags: ['converters', 'frequency', 'units'],
    aliases: [
      'convert 3.5 ghz to mhz',
      'change rpm to hertz',
      'radio frequency units',
    ],
    load: () => import('./category-converter'),
  },
  {
    id: 'speed-typing-test',
    name: 'Speed Typing Test',
    slug: 'speed-typing-test',
    description:
      'Test your typing speed with a timed passage, showing words per minute, accuracy and error count.',
    categoryId: 'converters',
    icon: 'PenTool',
    keywords: ['wpm', 'typing speed', 'accuracy', 'keyboard', 'words per minute'],
    tags: ['converters', 'typing', 'test'],
    aliases: [
      'how fast do i type',
      'take a typing speed test',
      'check my words per minute',
    ],
    featured: true,
    popular: true,
    load: () => import('./speed-typing-test'),
  },
])
