/**
 * A curated, hand-checked set of formulas for the Cheat Sheet Generator.
 *
 * Everything in this file was written by hand and checked against standard
 * references — nothing here is generated or guessed, and nothing is invented.
 */

export interface FormulaSymbol {
  /** The symbol as it appears in the formula. */
  symbol: string
  /** What the symbol stands for. */
  meaning: string
}

export interface Formula {
  /** The name of the formula or rule. */
  name: string
  /** The formula itself, written in plain text. */
  formula: string
  /** The meaning of each symbol used. */
  symbols?: FormulaSymbol[]
  /** A short practical note. */
  note?: string
}

export interface FormulaCategory {
  id: string
  label: string
  formulas: Formula[]
}

export const FORMULA_CATEGORIES: FormulaCategory[] = [
  {
    id: 'algebra',
    label: 'Algebra',
    formulas: [
      {
        name: 'Quadratic formula',
        formula: 'x = (-b ± sqrt(b² - 4ac)) / 2a',
        symbols: [
          { symbol: 'a, b, c', meaning: 'the coefficients of ax² + bx + c = 0' },
          { symbol: 'x', meaning: 'the solutions of the equation' },
        ],
        note: 'The number of real roots depends on the discriminant b² - 4ac: positive gives two, zero gives one, negative gives none.',
      },
      {
        name: 'Difference of squares',
        formula: 'a² - b² = (a - b)(a + b)',
        note: 'Multiply two binomials by this rule to factor a difference of squares quickly.',
      },
      {
        name: 'Perfect square trinomial',
        formula: 'a² + 2ab + b² = (a + b)²',
        note: 'The middle coefficient must be twice the product of the outer two for the trinomial to be a perfect square.',
      },
      {
        name: 'Product of two binomials (FOIL)',
        formula: '(a + b)(c + d) = ac + ad + bc + bd',
        note: 'First, Outer, Inner, Last.',
      },
      {
        name: 'Exponent rules',
        formula: 'aᵐ · aⁿ = aᵐ⁺ⁿ   aᵐ / aⁿ = aᵐ⁻ⁿ   (aᵐ)ⁿ = aᵐⁿ   a⁰ = 1',
        note: 'Powers of the same base add when multiplying and subtract when dividing.',
      },
      {
        name: 'Binomial theorem',
        formula: '(a + b)ⁿ = Σ C(n,k) · aⁿ⁻ᵏ · bᵏ,  k = 0 … n',
        symbols: [{ symbol: 'C(n,k)', meaning: 'the binomial coefficient n choose k' }],
        note: 'For (a + b)² this gives a² + 2ab + b².',
      },
      {
        name: 'Slope of a line',
        formula: 'm = (y₂ - y₁) / (x₂ - x₁)',
        note: 'The slope is the same for every pair of points on the same straight line.',
      },
      {
        name: 'Midpoint of a segment',
        formula: '((x₁ + x₂)/2, (y₁ + y₂)/2)',
      },
      {
        name: 'Simple interest',
        formula: 'I = P · r · t',
        symbols: [
          { symbol: 'P', meaning: 'principal amount' },
          { symbol: 'r', meaning: 'annual rate as a decimal' },
          { symbol: 't', meaning: 'time in years' },
        ],
      },
      {
        name: 'Compound interest',
        formula: 'A = P · (1 + r/n)^(n·t)',
        symbols: [
          { symbol: 'n', meaning: 'compounding periods per year' },
          { symbol: 'A', meaning: 'final amount' },
        ],
        note: 'Use n = 12 for monthly compounding and n = 365 (or 365.25) for daily compounding.',
      },
      {
        name: 'Logarithm rules',
        formula: 'log(xy) = log x + log y   log(x/y) = log x - log y   log(xⁿ) = n log x',
        note: 'Change of base: log_b x = ln x / ln b.',
      },
      {
        name: 'Converting between log and exponent',
        formula: 'bʸ = x   ⇔   y = log_b x',
      },
    ],
  },
  {
    id: 'derivatives',
    label: 'Derivatives',
    formulas: [
      {
        name: 'Power rule',
        formula: 'd/dx xⁿ = n · xⁿ⁻¹',
        note: 'Multiply by the exponent and drop it by one.',
      },
      {
        name: 'Sum and difference rule',
        formula: 'd/dx (f ± g) = f′ ± g′',
      },
      {
        name: 'Product rule',
        formula: 'd/dx (f · g) = f′ · g + f · g′',
      },
      {
        name: 'Quotient rule',
        formula: 'd/dx (f / g) = (f′ · g - f · g′) / g²',
      },
      {
        name: 'Chain rule',
        formula: 'd/dx f(g(x)) = f′(g(x)) · g′(x)',
        note: 'Differentiate the outside function first, then multiply by the derivative of the inside.',
      },
      {
        name: 'Derivatives of common functions',
        formula: 'd/dx sin x = cos x   d/dx cos x = -sin x   d/dx tan x = sec²x',
      },
      {
        name: 'Derivatives of exponential and log functions',
        formula: 'd/dx eˣ = eˣ   d/dx ln x = 1/x   d/dx aˣ = aˣ ln a',
      },
      {
        name: 'Constant multiple and constant rule',
        formula: 'd/dx (c · f) = c · f′   d/dx c = 0',
      },
    ],
  },
  {
    id: 'integrals',
    label: 'Integrals',
    formulas: [
      {
        name: 'Power rule for integration',
        formula: '∫ xⁿ dx = xⁿ⁺¹ / (n + 1) + C',
        note: 'Valid for n ≠ -1. Always add the constant of integration C.',
      },
      {
        name: 'Special integrals',
        formula: '∫ 1/x dx = ln|x| + C   ∫ eˣ dx = eˣ + C',
      },
      {
        name: 'Trigonometric integrals',
        formula: '∫ sin x dx = -cos x + C   ∫ cos x dx = sin x + C   ∫ sec²x dx = tan x + C',
      },
      {
        name: 'Chain rule in reverse',
        formula: '∫ (a + b·x)ⁿ dx = (a + b·x)ⁿ⁺¹ / (b · (n + 1)) + C',
      },
      {
        name: 'Arctangent integral',
        formula: '∫ 1 / (a² + x²) dx = (1/a) · arctan(x/a) + C',
      },
      {
        name: 'Secant integral',
        formula: '∫ sec x dx = ln|sec x + tan x| + C',
      },
      {
        name: 'Arcsine integral',
        formula: '∫ 1 / sqrt(a² - x²) dx = arcsin(x/a) + C',
      },
    ],
  },
  {
    id: 'trigonometry',
    label: 'Trigonometry',
    formulas: [
      {
        name: 'Pythagorean theorem',
        formula: 'a² + b² = c²',
        note: 'c is the hypotenuse, the side opposite the right angle.',
      },
      {
        name: 'Right triangle ratios',
        formula: 'sin θ = opposite / hypotenuse   cos θ = adjacent / hypotenuse   tan θ = opposite / adjacent',
      },
      {
        name: 'Fundamental identities',
        formula: 'sin²θ + cos²θ = 1   1 + tan²θ = sec²θ   1 + cot²θ = csc²θ',
      },
      {
        name: 'Double-angle identities',
        formula: 'sin 2θ = 2 sin θ cos θ   cos 2θ = cos²θ - sin²θ   tan 2θ = 2 tan θ / (1 - tan²θ)',
      },
      {
        name: 'Angle sum and difference',
        formula: 'sin(α ± β) = sin α cos β ± cos α sin β   cos(α ± β) = cos α cos β ∓ sin α sin β',
      },
      {
        name: 'Law of sines',
        formula: 'a / sin A = b / sin B = c / sin C',
      },
      {
        name: 'Law of cosines',
        formula: 'c² = a² + b² - 2ab cos C',
      },
      {
        name: 'Radians and degrees',
        formula: '180° = π rad   360° = 2π rad   1 rad = 180/π degrees',
      },
    ],
  },
  {
    id: 'geometry',
    label: 'Geometry',
    formulas: [
      { name: 'Area of a circle', formula: 'A = π r²' },
      { name: 'Circumference of a circle', formula: 'C = 2π r' },
      { name: 'Area of a triangle', formula: 'A = ½ · b · h' },
      { name: 'Area of a trapezoid', formula: 'A = ½ · (a + b) · h' },
      { name: 'Area of a circular sector', formula: 'A = ½ · r² · θ', note: 'θ must be in radians.' },
      { name: 'Area of a parallelogram', formula: 'A = b · h' },
      { name: 'Volume of a cylinder', formula: 'V = π r² h' },
      { name: 'Volume of a sphere', formula: 'V = (4/3) · π r³' },
      { name: 'Surface area of a sphere', formula: 'A = 4π r²' },
      { name: 'Volume of a cone', formula: 'V = (1/3) · π r² h' },
      { name: 'Volume of a rectangular prism', formula: 'V = l · w · h' },
    ],
  },
  {
    id: 'physics',
    label: 'Physics',
    formulas: [
      {
        name: 'Newton’s second law',
        formula: 'F = m · a',
        note: 'Force in newtons, mass in kilograms, acceleration in m/s².',
      },
      {
        name: 'Newton’s law of gravitation',
        formula: 'F = G · m₁ · m₂ / r²',
      },
      {
        name: 'Kinetic energy',
        formula: 'KE = ½ · m · v²',
      },
      {
        name: 'Gravitational potential energy',
        formula: 'PE = m · g · h',
      },
      {
        name: 'Elastic potential energy',
        formula: 'E = ½ · k · x²',
      },
      {
        name: 'Momentum',
        formula: 'p = m · v',
      },
      {
        name: 'Conservation of momentum',
        formula: 'p₁ + p₂ = p₃ + p₄',
      },
      {
        name: 'Wave speed',
        formula: 'v = f · λ',
        symbols: [
          { symbol: 'f', meaning: 'frequency in hertz' },
          { symbol: 'λ', meaning: 'wavelength in metres' },
        ],
      },
      {
        name: 'Ohm’s law',
        formula: 'V = I · R',
      },
      {
        name: 'Electrical power',
        formula: 'P = V · I = W / t',
      },
      {
        name: 'Density',
        formula: 'ρ = m / V',
      },
      {
        name: 'Ideal gas law',
        formula: 'P · V = n · R · T',
        symbols: [
          { symbol: 'n', meaning: 'number of moles' },
          { symbol: 'R', meaning: '8.314 J/(mol·K)' },
        ],
      },
      {
        name: 'Circular orbit speed',
        formula: 'v = sqrt(G · M / r)',
      },
      {
        name: 'Weight',
        formula: 'W = m · g',
        note: 'Standard gravity g ≈ 9.81 m/s² (9.80665 m/s² exactly).',
      },
    ],
  },
  {
    id: 'constants',
    label: 'Physical constants',
    formulas: [
      { name: 'Speed of light', formula: 'c = 299 792 458 m/s', note: 'Exact.' },
      { name: 'Standard gravity', formula: 'g = 9.80665 m/s²', note: 'Exact.' },
      { name: 'Planck constant', formula: 'h = 6.62607015 × 10⁻³⁴ J·s', note: 'Exact.' },
      { name: 'Reduced Planck constant', formula: 'ħ = 1.054571817 × 10⁻³⁴ J·s' },
      { name: 'Avogadro constant', formula: 'N_A = 6.02214076 × 10²³ mol⁻¹', note: 'Exact.' },
      { name: 'Boltzmann constant', formula: 'k = 1.380649 × 10⁻²³ J/K', note: 'Exact.' },
      { name: 'Molar gas constant', formula: 'R = 8.314462618 J/(mol·K)' },
      { name: 'Elementary charge', formula: 'e = 1.602176634 × 10⁻¹⁹ C', note: 'Exact.' },
      { name: 'Newton’s gravitational constant', formula: 'G = 6.67430 × 10⁻¹¹ N·m²/kg²' },
      { name: 'Vacuum permittivity', formula: 'ε₀ = 8.8541878128 × 10⁻¹² F/m' },
      { name: 'Stefan–Boltzmann constant', formula: 'σ = 5.670374419 × 10⁻⁸ W·m⁻²·K⁻⁴' },
      { name: 'Astronomical unit', formula: '1 au = 1.495978707 × 10¹¹ m', note: 'Exact.' },
      { name: 'Atomic mass unit', formula: 'u = 1.66053906660 × 10⁻²⁷ kg' },
      { name: 'Pi', formula: 'π = 3.141592653589793' },
      { name: "Euler's number", formula: 'e = 2.718281828459045' },
    ],
  },
  {
    id: 'conversions',
    label: 'Unit conversions',
    formulas: [
      { name: 'Length', formula: '1 km = 1000 m   1 m = 100 cm   1 ft = 12 in = 0.3048 m' },
      { name: 'Length (imperial)', formula: '1 inch = 2.54 cm (exact)   1 mile = 1.609344 km (exact)' },
      { name: 'Mass', formula: '1 kg = 1000 g   1 lb = 0.45359237 kg (exact)   1 oz = 28.349523125 g' },
      { name: 'Volume', formula: '1 L = 1000 mL = 1 dm³   1 US gallon = 3.785411784 L' },
      { name: 'Temperature', formula: '°F = (9/5)·°C + 32   K = °C + 273.15' },
      { name: 'Time', formula: '1 hour = 60 min   1 day = 24 hours   1 week = 7 days' },
      { name: 'Energy', formula: '1 cal = 4.184 J   1 kWh = 3.6 × 10⁶ J   1 eV = 1.602176634 × 10⁻¹⁹ J' },
      { name: 'Pressure', formula: '1 atm = 101 325 Pa   1 bar = 10⁵ Pa   1 torr = 133.322 Pa' },
      { name: 'Angle', formula: '1 rad = 180/π degrees   1° = π/180 rad' },
      { name: 'Data sizes', formula: '1 KiB = 1024 B   1 KB = 1000 B' },
    ],
  },
  {
    id: 'number-bases',
    label: 'Number bases',
    formulas: [
      {
        name: 'Binary to decimal',
        formula: 'value = Σ (digit × 2^position)',
        note: 'Count positions from 0 at the right: 1011₂ = 8 + 0 + 2 + 1 = 11.',
      },
      {
        name: 'Decimal to binary',
        formula: 'divide by 2 repeatedly and read the remainders bottom to top',
      },
      {
        name: 'Hexadecimal digits',
        formula: '0–9 then A = 10, B = 11, C = 12, D = 13, E = 14, F = 15',
      },
      {
        name: 'Hexadecimal to decimal',
        formula: 'value = Σ (digit × 16^position)',
      },
      {
        name: 'Octal to decimal',
        formula: 'value = Σ (digit × 8^position)',
      },
      {
        name: 'Useful powers of two',
        formula: '2¹⁰ = 1024   2¹⁶ = 65 536   2²⁰ = 1 048 576   2³² = 4 294 967 296',
      },
      {
        name: 'Bitwise logic',
        formula: 'AND = 1 only when both bits are 1   OR = 1 when either bit is 1   XOR = 1 when the bits differ',
      },
    ],
  },
  {
    id: 'probability',
    label: 'Probability and statistics',
    formulas: [
      {
        name: 'Addition rule',
        formula: 'P(A ∪ B) = P(A) + P(B) - P(A ∩ B)',
      },
      {
        name: 'Multiplication rule',
        formula: 'P(A ∩ B) = P(A) · P(B | A)',
      },
      {
        name: 'Complement rule',
        formula: 'P(Aᶜ) = 1 - P(A)',
      },
      {
        name: 'Bayes’ theorem',
        formula: 'P(A | B) = P(B | A) · P(A) / P(B)',
      },
      {
        name: 'Binomial probability',
        formula: 'P(X = k) = C(n,k) · pᵏ · (1 - p)ⁿ⁻ᵏ',
      },
      {
        name: 'Expected value',
        formula: 'E[X] = Σ (x · P(x))',
      },
      {
        name: 'Variance and standard deviation',
        formula: 'σ² = Σ (x - μ)² / n   σ = sqrt(σ²)',
      },
      {
        name: 'z-score',
        formula: 'z = (x - μ) / σ',
      },
      {
        name: 'Empirical rule (68–95–99.7)',
        formula: 'about 68% of data lies within 1σ, 95% within 2σ and 99.7% within 3σ of the mean',
      },
    ],
  },
  {
    id: 'chemistry',
    label: 'Chemistry',
    formulas: [
      {
        name: 'Mole from mass',
        formula: 'n = m / M',
        symbols: [
          { symbol: 'm', meaning: 'mass in grams' },
          { symbol: 'M', meaning: 'molar mass in g/mol' },
        ],
      },
      {
        name: 'Number of particles',
        formula: 'N = n · N_A',
      },
      {
        name: 'Molarity',
        formula: 'M = moles of solute / litres of solution',
      },
      {
        name: 'Dilution',
        formula: 'M₁ · V₁ = M₂ · V₂',
      },
      {
        name: 'pH',
        formula: 'pH = -log₁₀[H⁺]',
      },
      {
        name: 'pOH',
        formula: 'pOH = 14 - pH',
        note: 'Valid at 25 °C, where pH + pOH = 14.',
      },
      {
        name: 'Half-life',
        formula: 'N = N₀ · (1/2)^(t / t½)',
      },
      {
        name: 'Percent yield',
        formula: 'yield % = (actual yield / theoretical yield) × 100',
      },
      {
        name: 'Ideal gas law',
        formula: 'P · V = n · R · T',
        note: 'R = 0.08206 L·atm/(mol·K) when P is in atmospheres and V in litres.',
      },
    ],
  },
  {
    id: 'shortcuts',
    label: 'Keyboard shortcuts',
    formulas: [
      { name: 'Find on the page', formula: 'Ctrl + F' },
      { name: 'Print', formula: 'Ctrl + P' },
      { name: 'Save', formula: 'Ctrl + S' },
      { name: 'Undo', formula: 'Ctrl + Z' },
      { name: 'Redo', formula: 'Ctrl + Y   (or Ctrl + Shift + Z)' },
      { name: 'Copy, cut, paste', formula: 'Ctrl + C   Ctrl + X   Ctrl + V' },
      { name: 'Select everything', formula: 'Ctrl + A' },
      { name: 'Reopen the last closed tab', formula: 'Ctrl + Shift + T' },
      { name: 'New private window', formula: 'Ctrl + Shift + N' },
      { name: 'Hard reload (bypass cache)', formula: 'Ctrl + Shift + R' },
      { name: 'Focus the address bar', formula: 'Ctrl + L' },
      { name: 'Zoom in, zoom out, reset', formula: 'Ctrl + +   Ctrl + -   Ctrl + 0' },
      { name: 'Switch browser tabs', formula: 'Ctrl + Tab   Ctrl + Shift + Tab' },
      { name: 'Show keyboard shortcuts', formula: 'Ctrl + /  or  F1' },
    ],
  },
]

export const ALL_FORMULAS: { category: string; formula: Formula }[] = FORMULA_CATEGORIES.flatMap(
  (category) => category.formulas.map((formula) => ({ category: category.label, formula })),
)
