const superscript = (value: number) => String(value).replace(/[-\d]/g, (c) => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)])

/** Three significant digits, with a power of ten once decimals stop being readable. */
export function compact(value: number, digits = 3) {
  if (value === 0) return '0'
  const size = Math.abs(value)
  if (size >= 0.001 && size < 100_000) return Number(value.toPrecision(digits)).toLocaleString('en-US', { maximumFractionDigits: 8 })
  const [mantissa, exponent] = value.toExponential(digits - 1).split('e')
  return mantissa + ' × 10' + superscript(Number(exponent))
}

/** A probability as a percentage. Small nonzero values stay visible and 100% is never reached by rounding. */
export function probability(value: number) {
  const percent = value * 100
  if (percent === 0) return '0%'
  if (percent < 0.001) return '<0.001%'
  if (percent < 1) return Number(percent.toPrecision(percent < 0.01 ? 1 : 2)) + '%'
  if (value < 1 && percent > 99.995) return '>99.99%'
  return percent.toFixed(2) + '%'
}

/** A percentage that is already on a 0–100 scale. */
export function percentage(value: number) {
  if (value === 0) return '0%'
  return (Math.abs(value) < 0.1 ? value.toFixed(4) : value.toFixed(2)) + '%'
}

export const ratio = (a: number, b: number) => {
  const times = Math.max(a, b) / Math.min(a, b)
  return times >= 100 ? Math.round(times).toLocaleString('en-US') : times >= 20 ? times.toFixed(0) : times.toFixed(1)
}

/** Axis label for a decade, given its exponent. */
export const powerOfTen = (exponent: number) => exponent >= -3 && exponent <= 3
  ? String(Number((10 ** exponent).toPrecision(2))) : '10' + superscript(exponent)
