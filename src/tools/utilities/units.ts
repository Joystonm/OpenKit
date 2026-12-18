/**
 * The master unit table used by the general-purpose Unit Converter and by the
 * dedicated category converters.
 *
 * Every factor is exact:
 *  - 1 inch = 0.0254 m (exactly, by international agreement)
 *  - 1 pound = 0.45359237 kg (exactly)
 *  - 1 US gallon = 3.785411784 L (exactly)
 *
 * Conversions go through a category base unit, so a conversion is always
 * `value * fromFactor + fromOffset` → base → `(base - toOffset) / toFactor`.
 * The only affine scales are the temperature ones (°C, °F, K, °R, °Ré).
 */

export interface Unit {
  id: string
  label: string
  /** Symbol shown in the unit list, e.g. `m`, `kg`, `°C`. */
  symbol: string
  /** Multiplier from this unit to the category base unit. */
  factor: number
  /** Offset applied after multiplying, in base units (temperature only). */
  offset?: number
}

export interface UnitCategory {
  id: string
  label: string
  /** Label of the base unit, used in the "1 x = y" line. */
  baseLabel: string
  /** Id of the unit the conversion goes through. */
  baseUnitId: string
  units: Unit[]
}

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    label: 'Length',
    baseLabel: 'm',
    baseUnitId: 'm',
    units: [
      { id: 'nm', label: 'Nanometre', symbol: 'nm', factor: 1e-9 },
      { id: 'um', label: 'Micrometre', symbol: 'µm', factor: 1e-6 },
      { id: 'mm', label: 'Millimetre', symbol: 'mm', factor: 0.001 },
      { id: 'cm', label: 'Centimetre', symbol: 'cm', factor: 0.01 },
      { id: 'm', label: 'Metre', symbol: 'm', factor: 1 },
      { id: 'km', label: 'Kilometre', symbol: 'km', factor: 1000 },
      { id: 'in', label: 'Inch', symbol: 'in', factor: 0.0254 },
      { id: 'ft', label: 'Foot', symbol: 'ft', factor: 0.3048 },
      { id: 'yd', label: 'Yard', symbol: 'yd', factor: 0.9144 },
      { id: 'mi', label: 'Mile', symbol: 'mi', factor: 1609.344 },
      { id: 'nmi', label: 'Nautical mile', symbol: 'nmi', factor: 1852 },
      { id: 'mil', label: 'Mil (thousandth of an inch)', symbol: 'mil', factor: 2.54e-5 },
      { id: 'furlong', label: 'Furlong', symbol: 'furlong', factor: 201.168 },
      { id: 'fathom', label: 'Fathom', symbol: 'fathom', factor: 1.8288 },
      { id: 'league', label: 'League', symbol: 'league', factor: 4828.032 },
      { id: 'angstrom', label: 'Ångström', symbol: 'Å', factor: 1e-10 },
      { id: 'au', label: 'Astronomical unit', symbol: 'AU', factor: 149597870700 },
      { id: 'ly', label: 'Light year', symbol: 'ly', factor: 9460730472580800 },
      { id: 'pc', label: 'Parsec', symbol: 'pc', factor: 3.085677581491367e16 },
    ],
  },
  {
    id: 'mass',
    label: 'Mass / Weight',
    baseLabel: 'kg',
    baseUnitId: 'kg',
    units: [
      { id: 'mg', label: 'Milligram', symbol: 'mg', factor: 1e-6 },
      { id: 'g', label: 'Gram', symbol: 'g', factor: 0.001 },
      { id: 'kg', label: 'Kilogram', symbol: 'kg', factor: 1 },
      { id: 't', label: 'Tonne (metric)', symbol: 't', factor: 1000 },
      { id: 'oz', label: 'Ounce', symbol: 'oz', factor: 0.028349523125 },
      { id: 'lb', label: 'Pound', symbol: 'lb', factor: 0.45359237 },
      { id: 'st', label: 'Stone', symbol: 'st', factor: 6.35029318 },
      { id: 'ton_us', label: 'Short ton (US)', symbol: 'ton', factor: 907.18474 },
      { id: 'ton_uk', label: 'Long ton (UK)', symbol: 'long ton', factor: 1016.0469088 },
      { id: 'grain', label: 'Grain', symbol: 'gr', factor: 6.479891e-5 },
      { id: 'ct', label: 'Metric carat', symbol: 'ct', factor: 0.0002 },
      { id: 'slug', label: 'Slug', symbol: 'slug', factor: 14.593902937206364 },
    ],
  },
  {
    id: 'volume',
    label: 'Volume',
    baseLabel: 'L',
    baseUnitId: 'l',
    units: [
      { id: 'ml', label: 'Millilitre', symbol: 'mL', factor: 0.001 },
      { id: 'l', label: 'Litre', symbol: 'L', factor: 1 },
      { id: 'm3', label: 'Cubic metre', symbol: 'm³', factor: 1000 },
      { id: 'cm3', label: 'Cubic centimetre', symbol: 'cm³', factor: 0.001 },
      { id: 'in3', label: 'Cubic inch', symbol: 'in³', factor: 0.016387064 },
      { id: 'ft3', label: 'Cubic foot', symbol: 'ft³', factor: 28.316846592 },
      { id: 'yd3', label: 'Cubic yard', symbol: 'yd³', factor: 764.554857984 },
      { id: 'gal_us', label: 'US gallon', symbol: 'gal (US)', factor: 3.785411784 },
      { id: 'gal_uk', label: 'Imperial gallon', symbol: 'gal (UK)', factor: 4.54609 },
      { id: 'qt_us', label: 'US quart', symbol: 'qt (US)', factor: 0.946352946 },
      { id: 'pt_us', label: 'US pint', symbol: 'pt (US)', factor: 0.473176473 },
      { id: 'floz_us', label: 'US fluid ounce', symbol: 'fl oz (US)', factor: 0.0295735295625 },
      { id: 'tbsp', label: 'Tablespoon (US)', symbol: 'tbsp', factor: 0.01478676478125 },
      { id: 'tsp', label: 'Teaspoon (US)', symbol: 'tsp', factor: 0.00492892159375 },
      { id: 'cup_us', label: 'Cup (US)', symbol: 'cup', factor: 0.2365882365 },
      { id: 'bbl_oil', label: 'Barrel (oil)', symbol: 'bbl', factor: 158.987294928 },
    ],
  },
  {
    id: 'area',
    label: 'Area',
    baseLabel: 'm²',
    baseUnitId: 'm2',
    units: [
      { id: 'mm2', label: 'Square millimetre', symbol: 'mm²', factor: 1e-6 },
      { id: 'cm2', label: 'Square centimetre', symbol: 'cm²', factor: 1e-4 },
      { id: 'm2', label: 'Square metre', symbol: 'm²', factor: 1 },
      { id: 'km2', label: 'Square kilometre', symbol: 'km²', factor: 1e6 },
      { id: 'ha', label: 'Hectare', symbol: 'ha', factor: 10000 },
      { id: 'in2', label: 'Square inch', symbol: 'in²', factor: 0.00064516 },
      { id: 'ft2', label: 'Square foot', symbol: 'ft²', factor: 0.09290304 },
      { id: 'yd2', label: 'Square yard', symbol: 'yd²', factor: 0.83612736 },
      { id: 'acre', label: 'Acre', symbol: 'acre', factor: 4046.8564224 },
      { id: 'mi2', label: 'Square mile', symbol: 'mi²', factor: 2589988.110336 },
      { id: 'rood', label: 'Rood', symbol: 'rood', factor: 1011.7141056 },
    ],
  },
  {
    id: 'temperature',
    label: 'Temperature',
    baseLabel: '°C',
    baseUnitId: 'c',
    units: [
      { id: 'c', label: 'Celsius', symbol: '°C', factor: 1, offset: 0 },
      { id: 'f', label: 'Fahrenheit', symbol: '°F', factor: 5 / 9, offset: -160 / 9 },
      { id: 'k', label: 'Kelvin', symbol: 'K', factor: 1, offset: -273.15 },
      { id: 'r', label: 'Rankine', symbol: '°R', factor: 5 / 9, offset: -273.15 },
      { id: 're', label: 'Réaumur', symbol: '°Ré', factor: 1.25, offset: 0 },
    ],
  },
  {
    id: 'speed',
    label: 'Speed',
    baseLabel: 'm/s',
    baseUnitId: 'ms',
    units: [
      { id: 'ms', label: 'Metre per second', symbol: 'm/s', factor: 1 },
      { id: 'kmh', label: 'Kilometre per hour', symbol: 'km/h', factor: 1 / 3.6 },
      { id: 'mph', label: 'Mile per hour', symbol: 'mph', factor: 0.44704 },
      { id: 'fps', label: 'Foot per second', symbol: 'ft/s', factor: 0.3048 },
      { id: 'kn', label: 'Knot', symbol: 'kn', factor: 1852 / 3600 },
      { id: 'mach', label: 'Mach (sea level)', symbol: 'M', factor: 340.29 },
      { id: 'c_light', label: 'Speed of light', symbol: 'c', factor: 299792458 },
      { id: 'mmin', label: 'Metre per minute', symbol: 'm/min', factor: 1 / 60 },
      { id: 'kmsec', label: 'Kilometre per second', symbol: 'km/s', factor: 1000 },
    ],
  },
  {
    id: 'data',
    label: 'Data size',
    baseLabel: 'B',
    baseUnitId: 'byte',
    units: [
      { id: 'bit', label: 'Bit', symbol: 'bit', factor: 0.125 },
      { id: 'byte', label: 'Byte', symbol: 'B', factor: 1 },
      { id: 'kb', label: 'Kilobyte (1000 bytes)', symbol: 'KB', factor: 1000 },
      { id: 'kib', label: 'Kibibyte (1024 bytes)', symbol: 'KiB', factor: 1024 },
      { id: 'mb', label: 'Megabyte (10⁶ bytes)', symbol: 'MB', factor: 1e6 },
      { id: 'mib', label: 'Mebibyte (2²⁰ bytes)', symbol: 'MiB', factor: 1048576 },
      { id: 'gb', label: 'Gigabyte (10⁹ bytes)', symbol: 'GB', factor: 1e9 },
      { id: 'gib', label: 'Gibibyte (2³⁰ bytes)', symbol: 'GiB', factor: 1073741824 },
      { id: 'tb', label: 'Terabyte (10¹² bytes)', symbol: 'TB', factor: 1e12 },
      { id: 'tib', label: 'Tebibyte (2⁴⁰ bytes)', symbol: 'TiB', factor: 1099511627776 },
      { id: 'pb', label: 'Petabyte (10¹⁵ bytes)', symbol: 'PB', factor: 1e15 },
      { id: 'pib', label: 'Pebibyte (2⁵⁰ bytes)', symbol: 'PiB', factor: 1125899906842624 },
    ],
  },
  {
    id: 'time',
    label: 'Time duration',
    baseLabel: 's',
    baseUnitId: 's',
    units: [
      { id: 'ns', label: 'Nanosecond', symbol: 'ns', factor: 1e-9 },
      { id: 'us', label: 'Microsecond', symbol: 'µs', factor: 1e-6 },
      { id: 'ms', label: 'Millisecond', symbol: 'ms', factor: 0.001 },
      { id: 's', label: 'Second', symbol: 's', factor: 1 },
      { id: 'min', label: 'Minute', symbol: 'min', factor: 60 },
      { id: 'h', label: 'Hour', symbol: 'h', factor: 3600 },
      { id: 'day', label: 'Day', symbol: 'd', factor: 86400 },
      { id: 'week', label: 'Week', symbol: 'wk', factor: 604800 },
      { id: 'fortnight', label: 'Fortnight', symbol: 'fn', factor: 1209600 },
      {
        id: 'month_avg',
        label: 'Month (average, 365.2425/12 days)',
        symbol: 'mo',
        factor: 2629746,
      },
      { id: 'year_greg', label: 'Year (Gregorian average)', symbol: 'yr', factor: 31556952 },
      { id: 'year_julian', label: 'Year (Julian, 365.25 days)', symbol: 'yr', factor: 31557600 },
    ],
  },
  {
    id: 'pressure',
    label: 'Pressure',
    baseLabel: 'Pa',
    baseUnitId: 'pa',
    units: [
      { id: 'pa', label: 'Pascal', symbol: 'Pa', factor: 1 },
      { id: 'hpa', label: 'Hectopascal', symbol: 'hPa', factor: 100 },
      { id: 'kpa', label: 'Kilopascal', symbol: 'kPa', factor: 1000 },
      { id: 'mpa', label: 'Megapascal', symbol: 'MPa', factor: 1e6 },
      { id: 'bar', label: 'Bar', symbol: 'bar', factor: 100000 },
      { id: 'mbar', label: 'Millibar', symbol: 'mbar', factor: 100 },
      { id: 'atm', label: 'Standard atmosphere', symbol: 'atm', factor: 101325 },
      { id: 'torr', label: 'Torr', symbol: 'Torr', factor: 101325 / 760 },
      { id: 'psi', label: 'Pound per square inch', symbol: 'psi', factor: 6894.757293168361 },
      { id: 'mmhg', label: 'Millimetre of mercury', symbol: 'mmHg', factor: 133.322387415 },
      { id: 'inhg', label: 'Inch of mercury', symbol: 'inHg', factor: 3386.388640341 },
      { id: 'kgfcm2', label: 'Kilogram-force per cm²', symbol: 'kgf/cm²', factor: 98066.5 },
      { id: 'mwc', label: 'Metre of water column', symbol: 'mH₂O', factor: 9806.65 },
    ],
  },
  {
    id: 'energy',
    label: 'Energy',
    baseLabel: 'J',
    baseUnitId: 'j',
    units: [
      { id: 'j', label: 'Joule', symbol: 'J', factor: 1 },
      { id: 'kj', label: 'Kilojoule', symbol: 'kJ', factor: 1000 },
      { id: 'cal', label: 'Calorie (thermochemical)', symbol: 'cal', factor: 4.184 },
      { id: 'kcal', label: 'Kilocalorie', symbol: 'kcal', factor: 4184 },
      { id: 'wh', label: 'Watt hour', symbol: 'Wh', factor: 3600 },
      { id: 'kwh', label: 'Kilowatt hour', symbol: 'kWh', factor: 3600000 },
      { id: 'btu', label: 'British thermal unit (IT)', symbol: 'BTU', factor: 1055.05585262 },
      { id: 'therm', label: 'Therm (US)', symbol: 'thm', factor: 105505585.262 },
      { id: 'erg', label: 'Erg', symbol: 'erg', factor: 1e-7 },
      { id: 'ftlb', label: 'Foot pound', symbol: 'ft·lb', factor: 1.3558179483314004 },
      { id: 'ev', label: 'Electronvolt', symbol: 'eV', factor: 1.602176634e-19 },
      { id: 'tnt_ton', label: 'Ton of TNT', symbol: 't TNT', factor: 4.184e9 },
      { id: 'tnt_kg', label: 'Kilogram of TNT', symbol: 'kg TNT', factor: 4.184e6 },
    ],
  },
  {
    id: 'angle',
    label: 'Angle',
    baseLabel: '°',
    baseUnitId: 'deg',
    units: [
      { id: 'deg', label: 'Degree', symbol: '°', factor: 1 },
      { id: 'rad', label: 'Radian', symbol: 'rad', factor: 180 / Math.PI },
      { id: 'grad', label: 'Gradian', symbol: 'gon', factor: 0.9 },
      { id: 'arcmin', label: 'Arcminute', symbol: "'", factor: 1 / 60 },
      { id: 'arcsec', label: 'Arcsecond', symbol: '"', factor: 1 / 3600 },
      { id: 'turn', label: 'Turn', symbol: 'turn', factor: 360 },
      { id: 'mrad', label: 'Milliradian', symbol: 'mrad', factor: 180 / (Math.PI * 1000) },
    ],
  },
  {
    id: 'frequency',
    label: 'Frequency',
    baseLabel: 'Hz',
    baseUnitId: 'hz',
    units: [
      { id: 'hz', label: 'Hertz', symbol: 'Hz', factor: 1 },
      { id: 'khz', label: 'Kilohertz', symbol: 'kHz', factor: 1000 },
      { id: 'mhz', label: 'Megahertz', symbol: 'MHz', factor: 1e6 },
      { id: 'ghz', label: 'Gigahertz', symbol: 'GHz', factor: 1e9 },
      { id: 'thz', label: 'Terahertz', symbol: 'THz', factor: 1e12 },
      { id: 'rpm', label: 'Revolutions per minute', symbol: 'rpm', factor: 1 / 60 },
      { id: 'rad_s', label: 'Radian per second', symbol: 'rad/s', factor: 1 / (2 * Math.PI) },
    ],
  },
]

export function findCategory(categoryId: string): UnitCategory | undefined {
  return UNIT_CATEGORIES.find((c) => c.id === categoryId)
}

export function findUnit(category: UnitCategory, unitId: string): Unit | undefined {
  return category.units.find((u) => u.id === unitId)
}

/**
 * Convert a value between two units of the same category using exact factors.
 */
export function convertUnit(
  category: UnitCategory,
  value: number,
  fromId: string,
  toId: string,
): number {
  const from = findUnit(category, fromId)
  const to = findUnit(category, toId)
  if (!from || !to) throw new Error('Unknown unit selected.')
  const base = value * from.factor + (from.offset ?? 0)
  return (base - (to.offset ?? 0)) / to.factor
}

/** Human label for a unit, e.g. `Knot (kn)`. */
export function unitLabel(unit: Unit): string {
  return `${unit.label} (${unit.symbol})`
}
