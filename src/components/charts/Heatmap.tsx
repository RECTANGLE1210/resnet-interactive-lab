import { useEffect, useRef, type MouseEvent } from 'react'
import { cn } from '../layout/Panels'

const VIR = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]]
export function viridis(t: number): [number, number, number] {
  t = Math.min(1, Math.max(0, t)) * 4
  const i = Math.min(3, Math.floor(t)), f = t - i
  return [0, 1, 2].map((k) => Math.round(VIR[i][k] + (VIR[i + 1][k] - VIR[i][k]) * f)) as [number, number, number]
}
const mix = (stops: number[][], t: number): [number, number, number] => {
  const position = Math.min(1, Math.max(0, t)) * (stops.length - 1)
  const index = Math.min(stops.length - 2, Math.floor(position))
  return [0, 1, 2].map((k) => Math.round(stops[index][k] + (stops[index + 1][k] - stops[index][k]) * (position - index))) as [number, number, number]
}
const PURPLE = [[247, 247, 245], [194, 165, 207], [118, 42, 131], [64, 0, 75]]
const GREEN = [[247, 247, 245], [166, 219, 160], [27, 120, 55], [0, 68, 27]]
/** Signed values from -1 to 1. Purple is negative, green is positive, and zero is neutral. */
export const diverge = (t: number) => mix(t < 0 ? PURPLE : GREEN, Math.abs(t))
/** Magnitudes from 0 to 1, pale to dark. Kept apart from the colors that identify models. */
export const magnitude = (t: number) => mix([[252, 250, 226], [203, 228, 157], [104, 181, 112], [25, 118, 74], [0, 60, 42], [4, 24, 20]], t)
export const grayscale = (t: number): [number, number, number] => { const v = Math.round(255 * Math.min(1, Math.max(0, t))); return [v, v, v] }
export const rgb = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`

export function Legend({ min, max, middle, cmap = viridis, label }: { min: string; max: string; middle?: string; cmap?: (t: number) => number[]; label?: string }) {
  const stops = Array.from({ length: 13 }, (_, i) => rgb(cmap(i / 12))).join(',')
  return <div className="w-full max-w-64 text-xs text-tx2">
    {label && <div className="mb-1">{label}</div>}
    <div className="h-2" style={{ background: `linear-gradient(90deg,${stops})` }} />
    <div className="mt-0.5 flex justify-between"><span>{min}</span>{middle && <span>{middle}</span>}<span>{max}</span></div>
  </div>
}

export function Heatmap({ data, cmap = viridis, size = 160, w, h, range, onCell, selected, className, onHover, label = 'Heatmap' }: {
  data: (number | null)[][]; cmap?: (t: number) => number[]; size?: number; w?: number; h?: number;
  range?: [number, number]; selected?: [number, number]; className?: string; label?: string;
  onCell?: (row: number, column: number) => void; onHover?: (row: number, column: number, value: number | null) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const rows = data.length
  const cols = data[0]?.length ?? 0
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !rows || !cols) return
    canvas.width = cols
    canvas.height = rows
    let low = Infinity
    let high = -Infinity
    if (range) [low, high] = range
    else {
      for (const row of data) for (const value of row) {
        if (value === null) continue
        low = Math.min(low, value)
        high = Math.max(high, value)
      }
    }
    const image = ctx.createImageData(cols, rows)
    data.forEach((row, y) => row.forEach((value, x) => {
      const color = value === null ? [198, 204, 211] : cmap((value - low) / (high - low || 1))
      image.data.set([...color, 255], (y * cols + x) * 4)
    }))
    ctx.putImageData(image, 0, 0)
  }, [data, cmap, range, rows, cols])

  const limit = (n: number, max: number) => Math.max(0, Math.min(max - 1, n))
  const position = (event: MouseEvent<HTMLCanvasElement>): [number, number] => {
    const b = event.currentTarget.getBoundingClientRect()
    return [limit(Math.floor((event.clientY - b.top) / b.height * rows), rows),
      limit(Math.floor((event.clientX - b.left) / b.width * cols), cols)]
  }
  if (!rows || !cols) return null
  return (
    <div className={cn('relative max-w-full', className)} style={{ width: w ?? size, height: h ?? size }}>
      <canvas ref={ref} aria-hidden={label ? undefined : true} aria-label={label || undefined} role={onCell ? 'group' : label ? 'img' : undefined} tabIndex={onCell ? 0 : undefined}
        className="px block h-full w-full"
        onClick={(event) => onCell?.(...position(event))}
        onMouseMove={(event) => { const [r, c] = position(event); onHover?.(r, c, data[r][c]) }}
        onKeyDown={(event) => {
          if (!onCell) return
          const directions: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }
          const delta = directions[event.key]
          if (!delta) return
          event.preventDefault()
          event.stopPropagation()
          const [r, c] = selected ?? [0, 0]
          onCell(limit(r + delta[0], rows), limit(c + delta[1], cols))
        }} />
      {selected && <div className="pointer-events-none absolute border border-white outline outline-1 outline-black" style={{
        left: 100 * selected[1] / cols + '%', top: 100 * selected[0] / rows + '%',
        width: 100 / cols + '%', height: 100 / rows + '%', minWidth: 3, minHeight: 3,
      }} />}
    </div>
  )
}
