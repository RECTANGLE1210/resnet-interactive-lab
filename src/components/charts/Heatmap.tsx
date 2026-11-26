import { useEffect, useRef, type MouseEvent } from 'react'
import { cn } from '../layout/Panels'

const VIR = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]]
export function viridis(t: number): [number, number, number] {
  t = Math.min(1, Math.max(0, t)) * 4
  const i = Math.min(3, Math.floor(t)), f = t - i
  return [0, 1, 2].map((k) => Math.round(VIR[i][k] + (VIR[i + 1][k] - VIR[i][k]) * f)) as [number, number, number]
}
export function diverge(t: number): [number, number, number] { // -1..1, white-ish zero
  t = Math.max(-1, Math.min(1, t))
  const a = Math.abs(t)
  const c = t < 0 ? [251, 113, 133] : [8, 145, 178]
  return [0, 1, 2].map((k) => Math.round(30 + (c[k] - 30) * a)) as [number, number, number]
}
export const grayscale = (t: number): [number, number, number] => { const v = Math.round(255 * Math.min(1, Math.max(0, t))); return [v, v, v] }
export const rgb = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`

export function Legend({ min, max, cmap = viridis, label }: { min: string; max: string; cmap?: (t: number) => number[]; label?: string }) {
  const stops = Array.from({ length: 8 }, (_, i) => rgb(cmap(i / 7))).join(',')
  return (
    <div className="w-full max-w-60">
      {label && <div className="mb-1 text-xs text-tx3">{label}</div>}
      <div className="h-2 rounded-sm" style={{ background: `linear-gradient(90deg,${stops})` }} />
      <div className="flex justify-between font-mono text-[11px] text-tx2"><span>{min}</span><span>{max}</span></div>
    </div>
  )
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
      const color = value === null ? [38, 50, 71] : cmap((value - low) / (high - low || 1))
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
      <canvas ref={ref} aria-label={label} role={onCell ? 'group' : 'img'} tabIndex={onCell ? 0 : undefined}
        className="px h-full w-full rounded-sm"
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
      {selected && <div className="pointer-events-none absolute border border-white" style={{
        left: 100 * selected[1] / cols + '%', top: 100 * selected[0] / rows + '%',
        width: 100 / cols + '%', height: 100 / rows + '%', minWidth: 3, minHeight: 3,
      }} />}
    </div>
  )
}
