import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import {
  ANGLE_UNITS,
  COOKING_VOLUME_UNITS,
  DATA_RATE_UNITS,
  GAS_MARKS,
  OVEN_FAN_OFFSET_C,
  PAPER_SIZES,
  convertAngle,
  convertFuel,
  convertOven,
  convertRate,
  convertTypography,
  convertVolume,
  celsiusToFahrenheit,
  fahrenheitToCelsius,
  fileSizeInBytes,
  gasMarkForCelsius,
  batteryAmpHours,
  batteryMilliAmpHours,
  batteryRuntimeHours,
  batteryWattHours,
  calculateTiles,
  formatDuration,
  lPer100KmToKmPerLitre,
  mmToInches,
  mpgUsToKmPerLitre,
  paperAreaM2,
  paperAspectRatio,
  paperWeightGrams,
  transferSeconds,
} from './lib'
import { w2ConverterTools } from './index'

describe('cooking volumes', () => {
  it('knows the US kitchen relationships', () => {
    expect(convertVolume(1, 'cup', 'tbsp')).toBeCloseTo(16, 10)
    expect(convertVolume(1, 'tbsp', 'tsp')).toBeCloseTo(3, 10)
    expect(convertVolume(1, 'pint', 'floz')).toBeCloseTo(16, 10)
    expect(convertVolume(1, 'quart', 'pint')).toBeCloseTo(2, 10)
    expect(convertVolume(1, 'cup', 'floz')).toBeCloseTo(8, 10)
  })

  it('uses the exact US fluid ounce (1 gallon = 231 cubic inches)', () => {
    expect(convertVolume(1, 'cup', 'ml')).toBeCloseTo(236.5882365, 9)
    expect(convertVolume(1, 'tsp', 'ml')).toBeCloseTo(4.92892159375, 11)
    expect(convertVolume(1, 'floz', 'ml')).toBeCloseTo(29.5735295625, 10)
  })

  it('keeps the UK cup separate from the US cup', () => {
    // 236.5882365 US ml over 284.130625 UK ml.
    expect(convertVolume(1, 'cup', 'cup_uk')).toBeCloseTo(0.832674, 5)
    expect(convertVolume(1, 'quart_uk', 'l')).toBeCloseTo(1.1365225, 9)
  })

  it('has a unit table with every unit in millilitres', () => {
    expect(COOKING_VOLUME_UNITS.length).toBeGreaterThanOrEqual(8)
    for (const unit of COOKING_VOLUME_UNITS) {
      expect(unit.millilitres).toBeGreaterThan(0)
    }
  })
})

describe('data rates', () => {
  it('converts between decimal bit rates', () => {
    expect(convertRate(1, 'mbps', 'kbps')).toBe(1000)
    expect(convertRate(1, 'gbps', 'mbps')).toBe(1000)
    expect(convertRate(1, 'mbps', 'bps')).toBe(1_000_000)
  })

  it('converts between bits and bytes', () => {
    expect(convertRate(1, 'mbps', 'MBps')).toBe(0.125)
    expect(convertRate(1, 'Bps', 'bps')).toBe(8)
  })

  it('converts between decimal and binary units', () => {
    expect(convertRate(1, 'MiBps', 'MBps')).toBeCloseTo(1.048576, 9)
    expect(convertRate(1, 'mibps', 'mbps')).toBeCloseTo(1.048576, 9)
  })

  it('has a rate for every unit', () => {
    for (const unit of DATA_RATE_UNITS) {
      expect(unit.bitsPerSecond).toBeGreaterThan(0)
    }
  })
})

describe('transfer times', () => {
  it('divides the bits of a file by the link rate', () => {
    // 1 GB = 8e9 bits, at 100 Mbit/s that is 80 seconds.
    expect(transferSeconds(1e9, 1e8, 0, 0)).toBeCloseTo(80, 9)
  })

  it('takes protocol overhead off the top', () => {
    // 10% overhead leaves 90 Mbit/s, so 8e9 / 9e7 = 88.888... seconds.
    expect(transferSeconds(1e9, 1e8, 10, 0)).toBeCloseTo(88.888889, 5)
  })

  it('adds the connection setup time', () => {
    expect(transferSeconds(1e9, 1e8, 0, 2.5)).toBeCloseTo(82.5, 9)
  })

  it('reports an infinite time when the link is dead', () => {
    expect(transferSeconds(1e9, 0, 0, 0)).toBe(Number.POSITIVE_INFINITY)
  })

  it('converts file sizes into bytes', () => {
    expect(fileSizeInBytes(1, 'gb')).toBe(1e9)
    expect(fileSizeInBytes(1, 'mib')).toBe(1024 ** 2)
  })

  it('formats durations for humans', () => {
    expect(formatDuration(90)).toBe('1 min 30 s')
    expect(formatDuration(3661)).toBe('1 h 1 min 1 s')
  })
})

describe('oven temperatures', () => {
  it('converts between Celsius and Fahrenheit', () => {
    expect(celsiusToFahrenheit(100)).toBe(212)
    expect(fahrenheitToCelsius(212)).toBe(100)
    expect(convertOven(180, 'celsius', 'fahrenheit')).toBe(356)
    expect(convertOven(350, 'fahrenheit', 'celsius')).toBeCloseTo(176.666667, 6)
  })

  it('shifts fan oven temperatures by 20 degrees', () => {
    expect(convertOven(180, 'celsius', 'fan_celsius')).toBe(180 - OVEN_FAN_OFFSET_C)
    expect(convertOven(160, 'fan_celsius', 'celsius')).toBe(180)
  })

  it('maps temperatures onto gas marks', () => {
    expect(convertOven(180, 'celsius', 'gas')).toBe(4)
    expect(convertOven(4, 'gas', 'celsius')).toBe(180)
    expect(convertOven(200, 'celsius', 'gas')).toBe(6)
    expect(gasMarkForCelsius(280)).toBeNull()
  })

  it('has ten gas marks in ascending order', () => {
    expect(GAS_MARKS).toHaveLength(10)
    expect(GAS_MARKS[0].mark).toBe(1)
    expect(GAS_MARKS[9].mark).toBe(10)
  })
})

describe('angles', () => {
  it('converts degrees and radians', () => {
    expect(convertAngle(180, 'deg', 'rad')).toBeCloseTo(Math.PI, 12)
    expect(convertAngle(Math.PI, 'rad', 'deg')).toBeCloseTo(180, 10)
  })

  it('knows a turn is 360 degrees', () => {
    expect(convertAngle(1, 'turn', 'deg')).toBe(360)
    expect(convertAngle(360, 'deg', 'turn')).toBe(1)
  })

  it('knows a right angle is 100 gradians', () => {
    expect(convertAngle(90, 'deg', 'grad')).toBeCloseTo(100, 10)
  })

  it('splits degrees into arcminutes and arcseconds', () => {
    expect(convertAngle(1, 'deg', 'arcmin')).toBeCloseTo(60, 10)
    expect(convertAngle(1, 'deg', 'arcsec')).toBeCloseTo(3600, 6)
    expect(convertAngle(1, 'arcmin', 'arcsec')).toBeCloseTo(60, 8)
  })

  it('has seven units', () => {
    expect(ANGLE_UNITS).toHaveLength(7)
  })
})

describe('fuel economy', () => {
  it('converts US mpg to litres per 100 km', () => {
    // 1 US mpg = 1.609344 km / 3.785411784 L = 0.425143707 km/L.
    expect(mpgUsToKmPerLitre(30)).toBeCloseTo(12.754311, 6)
    expect(convertFuel(30, 'mpg_us', 'l_100km')).toBeCloseTo(7.840486, 5)
  })

  it('converts UK mpg to litres per 100 km', () => {
    // 1 UK mpg = 1.609344 km / 4.54609 L = 0.354006190 km/L.
    expect(convertFuel(30, 'mpg_uk', 'km_l')).toBeCloseTo(10.620186, 5)
  })

  it('converts between the two metric units', () => {
    expect(lPer100KmToKmPerLitre(8)).toBe(12.5)
    expect(convertFuel(12.5, 'km_l', 'l_100km')).toBe(8)
  })

  it('round-trips through kilometres per litre', () => {
    expect(convertFuel(convertFuel(7.5, 'l_100km', 'km_l'), 'km_l', 'l_100km')).toBeCloseTo(7.5, 10)
  })
})

describe('typography units', () => {
  it('converts between the screen and print scales', () => {
    expect(convertTypography(1, 'in', 'px')).toBe(96)
    expect(convertTypography(16, 'px', 'pt')).toBeCloseTo(12, 10)
    expect(convertTypography(1, 'pc', 'pt')).toBeCloseTo(12, 10)
    expect(convertTypography(96, 'px', 'cm')).toBeCloseTo(2.54, 10)
  })

  it('treats em and rem as relative to the base font size', () => {
    expect(convertTypography(1, 'em', 'px', 16)).toBe(16)
    expect(convertTypography(1, 'rem', 'px', 20)).toBe(20)
    expect(convertTypography(16, 'px', 'em', 16)).toBe(1)
  })
})

describe('battery capacity', () => {
  it('turns milliamp-hours into watt-hours using the cell voltage', () => {
    // 2000 mAh at 3.7 V = 7.4 Wh.
    expect(batteryWattHours(2000, 'mah', 3.7)).toBeCloseTo(7.4, 10)
    expect(batteryWattHours(1, 'ah', 12)).toBe(12)
    expect(batteryWattHours(50, 'wh', 3.7)).toBe(50)
  })

  it('turns watt-hours back into charge', () => {
    expect(batteryMilliAmpHours(7.4, 3.7)).toBeCloseTo(2000, 6)
    expect(batteryAmpHours(7.4, 3.7)).toBeCloseTo(2, 9)
  })

  it('works out the runtime at a given power draw', () => {
    expect(batteryRuntimeHours(7.4, 10)).toBeCloseTo(0.74, 10)
    expect(batteryRuntimeHours(50, 25)).toBe(2)
  })

  it('refuses a zero voltage', () => {
    expect(batteryWattHours(2000, 'mah', 0)).toBeNaN()
  })
})

describe('paper sizes', () => {
  it('knows the area of an A4 sheet', () => {
    const a4 = PAPER_SIZES.find((size) => size.id === 'a4')
    expect(a4).toBeDefined()
    expect(paperAreaM2(a4!)).toBeCloseTo(0.06237, 10)
  })

  it('knows an A0 sheet is about a square metre', () => {
    const a0 = PAPER_SIZES.find((size) => size.id === 'a0')
    expect(paperAreaM2(a0!)).toBeCloseTo(0.999949, 9)
  })

  it('gives the ISO series the square-root-two ratio', () => {
    const a4 = PAPER_SIZES.find((size) => size.id === 'a4')
    expect(paperAspectRatio(a4!)).toBeCloseTo(1.4142857, 6)
  })

  it('converts millimetres to inches', () => {
    expect(mmToInches(25.4)).toBe(1)
    expect(mmToInches(210)).toBeCloseTo(8.2677165, 6)
  })

  it('weighs a sheet from its area and paper weight', () => {
    const a4 = PAPER_SIZES.find((size) => size.id === 'a4')
    expect(paperWeightGrams(a4!, 80)).toBeCloseTo(4.9896, 8)
  })
})

describe('tile calculator', () => {
  const room = {
    lengthM: 3,
    widthM: 4,
    tileLengthMm: 300,
    tileWidthMm: 300,
    groutMm: 3,
    wastePercent: 10,
    tilesPerBox: 11,
    groutDepthMm: 3,
  }

  it('measures the surface', () => {
    const result = calculateTiles(room)
    expect(result.floorAreaM2).toBe(12)
    expect(result.tileAreaM2).toBeCloseTo(0.09, 10)
    expect(result.moduleLengthM).toBeCloseTo(0.303, 10)
  })

  it('counts the tiles a layout needs, with the grout joint included', () => {
    const result = calculateTiles(room)
    // 12 m² over a 0.303 m × 0.303 m module is 130.706... tiles.
    expect(result.tilesByModule).toBeCloseTo(130.70614, 5)
    expect(result.tilesNeeded).toBe(131)
  })

  it('adds the waste allowance and works out the boxes', () => {
    const result = calculateTiles(room)
    expect(result.tilesWithWaste).toBe(144)
    expect(result.boxesNeeded).toBe(14)
    expect(result.areaCoveredM2).toBeCloseTo(12.96, 10)
    expect(result.spareAreaM2).toBeCloseTo(0.96, 10)
  })

  it('estimates the grout needed for the joints', () => {
    const result = calculateTiles(room)
    expect(result.groutLitres).toBeCloseTo(0.2079208, 6)
  })

  it('gives the same count both ways when there is no grout', () => {
    const result = calculateTiles({ ...room, groutMm: 0 })
    expect(result.tilesByModule).toBeCloseTo(result.tilesByArea, 10)
    expect(result.tilesNeeded).toBe(134)
  })
})

describe('the catalogue', () => {
  it('exposes exactly ten converter tools with unique conv- slugs', () => {
    expect(w2ConverterTools).toHaveLength(10)
    const slugs = w2ConverterTools.map((tool) => tool.slug)
    expect(new Set(slugs).size).toBe(10)
    for (const slug of slugs) expect(slug).toMatch(/^conv-[a-z0-9]+(?:-[a-z0-9]+)*$/)
  })

  it('gives every tool a category, keywords and aliases', () => {
    for (const tool of w2ConverterTools) {
      expect(tool.categoryId).toBe('converters')
      expect(tool.keywords.length).toBeGreaterThanOrEqual(2)
      expect(tool.aliases.length).toBeGreaterThanOrEqual(2)
      expect(tool.description.length).toBeLessThanOrEqual(160)
      expect(tool.description.length).toBeGreaterThan(0)
    }
  })

  it('marks at most two tools as popular and none as featured', () => {
    expect(w2ConverterTools.filter((tool) => tool.popular).length).toBeLessThanOrEqual(2)
    expect(w2ConverterTools.every((tool) => tool.featured === false)).toBe(true)
  })

  it('points every tool at an implementation module', () => {
    for (const tool of w2ConverterTools) {
      expect(typeof tool.load).toBe('function')
    }
  })
})

describe('the tool components', () => {
  it('renders every tool without crashing', async () => {
    for (const tool of w2ConverterTools) {
      const module = await tool.load()
      const Component = module.default
      const { container, unmount } = render(<Component tool={tool} />)
      expect(container.textContent?.trim().length ?? 0).toBeGreaterThan(0)
      unmount()
    }
  })

  it('labels every input and control', async () => {
    for (const tool of w2ConverterTools) {
      const module = await tool.load()
      const Component = module.default
      const { container, unmount } = render(<Component tool={tool} />)
      const controls = Array.from(container.querySelectorAll('input, select, textarea'))
      expect(controls.length).toBeGreaterThan(0)
      for (const control of controls) {
        const id = control.getAttribute('id')
        expect(id, `${tool.slug} has an unlabelled control`).toBeTruthy()
        expect(container.querySelector(`label[for="${id}"]`)).not.toBeNull()
      }
      unmount()
    }
  })

  it('announces results politely', async () => {
    for (const tool of w2ConverterTools) {
      const module = await tool.load()
      const Component = module.default
      const { container, unmount } = render(<Component tool={tool} />)
      expect(container.querySelector('[aria-live="polite"]')).not.toBeNull()
      unmount()
    }
  })
})
