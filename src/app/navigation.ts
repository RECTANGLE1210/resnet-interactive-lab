export const NAV = [
  ['overview', 'Introduction'],
  ['lab1', 'Degradation'],
  ['lab2', 'Gradient Flow'],
  ['lab3', 'Loss Landscape'],
  ['lab4', 'Feature Learning'],
  ['method', 'About'],
  ['presentation', 'Presentation Mode'],
] as const

export type PageId = (typeof NAV)[number][0]

export function readHash(hash: string): PageId {
  return NAV.find(([id]) => '#' + id === hash)?.[0] ?? 'overview'
}
