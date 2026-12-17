/** Round tick positions covering a linear domain. */
export function linearTicks(lo: number, hi: number, count = 5) {
  const raw = (hi - lo) / count || 1
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((unit) => unit * power).find((unit) => unit >= raw * 0.999) ?? power
  const ticks: number[] = []
  for (let i = Math.ceil(lo / step - 1e-9); i * step <= hi + step * 1e-9; i++) ticks.push(Number((i * step).toPrecision(12)))
  return ticks
}

/** Extends a maximum to a round tick so that no value rises above the labeled axis. */
export function ceilToTick(max: number) {
  if (max <= 0) return 1
  const [, step] = linearTicks(0, max)
  return step ? Number((Math.ceil(max / step - 1e-9) * step).toPrecision(12)) : max
}

/** Whole powers of ten inside a domain given as log10 values. */
export function decadeTicks(lo: number, hi: number) {
  const ticks: number[] = []
  for (let exponent = Math.ceil(lo - 1e-9); exponent <= hi + 1e-9; exponent++) ticks.push(exponent)
  return ticks
}

/** Pushes label positions apart so that neighbours never overlap, keeping their order. */
export function spread(positions: number[], gap: number, lo: number, hi: number) {
  if (!positions.length) return []
  const order = positions.map((_, index) => index).sort((a, b) => positions[a] - positions[b])
  const placed = [...positions]
  order.forEach((index, rank) => { if (rank) placed[index] = Math.max(placed[index], placed[order[rank - 1]] + gap) })
  const last = order[order.length - 1]
  if (placed[last] > hi) {
    placed[last] = hi
    for (let rank = order.length - 2; rank >= 0; rank--) placed[order[rank]] = Math.min(placed[order[rank]], placed[order[rank + 1]] - gap)
  }
  return placed.map((value) => Math.max(lo, value))
}
