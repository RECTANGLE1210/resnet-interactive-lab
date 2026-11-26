export const NAV = [
  ['overview', 'Overview', '◈'],
  ['lab1', 'Lab 01 — Degradation', '①'],
  ['lab2', 'Lab 02 — Gradient Flow', '②'],
  ['lab3', 'Lab 03 — Loss Landscape', '③'],
  ['lab4', 'Lab 04 — Feature Explorer', '④'],
  ['method', 'Methodology', '§'],
  ['presentation', 'Presentation Mode', '▶'],
] as const

export type PageId = (typeof NAV)[number][0]

export function readHash(hash: string): PageId {
  return NAV.find(([id]) => '#' + id === hash)?.[0] ?? 'overview'
}
