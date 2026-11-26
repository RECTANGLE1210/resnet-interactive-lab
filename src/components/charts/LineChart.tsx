import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { scaledValue } from '../../lib/data/adapters/experiment'
import { cn } from '../layout/Panels'

export function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(100, Math.floor(e.contentRect.width))))
    ro.observe(ref.current!)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

export type Series = { id: string; name: string; color: string; dash?: string; ys: (number | null)[]; xs?: number[] }
export function LineChart({ series, x0 = 1, x1 = 182, height = 280, log, cursor, onCursor, seps, xLabel, yLabel, yFmt = (v: number) => v.toPrecision(3), markX, zoom = [x0, x1], summary }: { series: Series[]; x0?: number; x1?: number; height?: number; log?: boolean; cursor?: number; onCursor?: (x: number) => void; seps?: number[]; xLabel?: string; yLabel?: string; yFmt?: (v: number) => string; markX?: number[]; zoom?: [number, number]; summary?: string }) {
  const [ref, W] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const m = { l: 56, r: 12, t: 10, b: 34 }
  const iw = W - m.l - m.r, ih = height - m.t - m.b
  const xs = (s: Series) => s.xs ?? s.ys.map((_, i) => x0 + i)
  const f = (v: number | null | undefined) => scaledValue(v, Boolean(log))
  const all = series.flatMap((s) => s.ys.map(f).filter((v): v is number => v !== null))
  let lo = Math.min(...all), hi = Math.max(...all)
  if (!isFinite(lo)) { lo = 0; hi = 1 }
  const pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad
  const X = (x: number) => m.l + ((x - zoom[0]) / (zoom[1] - zoom[0])) * iw
  const Y = (v: number) => m.t + ih - ((v - lo) / (hi - lo)) * ih
  const ticks = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4)
  const xt = Array.from({ length: 6 }, (_, i) => zoom[0] + ((zoom[1] - zoom[0]) * i) / 5)
  const positions = [...new Set(series.flatMap(xs))].filter((x) => x >= zoom[0] && x <= zoom[1])
  const at = (event: MouseEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const target = zoom[0] + (((event.clientX - bounds.left) * (W / bounds.width) - m.l) / iw) * (zoom[1] - zoom[0])
    return positions.reduce((nearest, x) => Math.abs(x - target) < Math.abs(nearest - target) ? x : nearest, positions[0] ?? zoom[0])
  }
  const shown = hover ?? cursor
  return (
    <div ref={ref} className="w-full">
      <svg width={W} height={height} role="img" aria-label={summary ?? yLabel} className="block select-none"
        onMouseMove={(e) => setHover(Math.min(zoom[1], Math.max(zoom[0], at(e))))} onMouseLeave={() => setHover(null)} onClick={(e) => onCursor?.(Math.min(x1, Math.max(x0, at(e))))}>
        {ticks.map((t, i) => (<g key={i}><line x1={m.l} x2={W - m.r} y1={m.t + ih - ((t - lo) / (hi - lo)) * ih} y2={m.t + ih - ((t - lo) / (hi - lo)) * ih} stroke="#263247" /><text x={m.l - 6} y={m.t + ih - ((t - lo) / (hi - lo)) * ih + 4} textAnchor="end" fontSize="11" fontFamily="JetBrains Mono" fill="#94a3b8">{log ? '1e' + t.toFixed(1) : yFmt(t)}</text></g>))}
        {xt.map((t, i) => <text key={i} x={X(t)} y={height - 16} textAnchor="middle" fontSize="11" fontFamily="JetBrains Mono" fill="#94a3b8">{Number(t.toFixed(zoom[1] - zoom[0] < 3 ? 2 : 0))}</text>)}
        {xLabel && <text x={m.l + iw / 2} y={height - 2} textAnchor="middle" fontSize="11" fill="#64748b">{xLabel}</text>}
        {yLabel && <text transform={`translate(12 ${m.t + ih / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="#64748b">{yLabel}</text>}
        {seps?.filter((s) => s >= zoom[0] && s <= zoom[1]).map((s) => <line key={s} x1={X(s)} x2={X(s)} y1={m.t} y2={m.t + ih} stroke="#64748b" strokeDasharray="2 4" />)}
        {markX?.filter((s) => s >= zoom[0] && s <= zoom[1]).map((s) => <g key={s}><line x1={X(s)} x2={X(s)} y1={m.t} y2={m.t + ih} stroke="#fbbf24" strokeOpacity=".5" strokeDasharray="1 3" /><text x={X(s) + 3} y={m.t + 10} fontSize="10" fill="#fbbf24" fontFamily="JetBrains Mono">lr÷10</text></g>)}
        {series.map((s) => {
          const px = xs(s)
          let d = '', pen = false
          s.ys.forEach((v, i) => { if (px[i] < zoom[0] || px[i] > zoom[1]) return; const point = f(v); if (point === null) { pen = false; return } d += `${pen ? 'L' : 'M'}${X(px[i]).toFixed(1)} ${Y(point).toFixed(1)}`; pen = true })
          return <g key={s.id}>
            <path d={d} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash} strokeLinejoin="round" />
            {s.ys.map((value, index) => {
              const point = f(value)
              if (point === null || px[index] < zoom[0] || px[index] > zoom[1] || f(s.ys[index - 1]) !== null || f(s.ys[index + 1]) !== null) return null
              return <circle key={px[index]} cx={X(px[index])} cy={Y(point)} r="3" fill={s.color} />
            })}
          </g>
        })}
        {shown != null && shown >= zoom[0] && shown <= zoom[1] && <line x1={X(shown)} x2={X(shown)} y1={m.t} y2={m.t + ih} stroke="#f1f5f9" strokeOpacity=".6" />}
        {shown != null && series.map((s) => { const i = xs(s).findIndex((x) => x === shown); const point = f(s.ys[i]); return point !== null && shown >= zoom[0] && shown <= zoom[1] ? <circle key={s.id} cx={X(shown)} cy={Y(point)} r="4" fill={s.color} stroke="#0b1120" strokeWidth="2" /> : null })}
      </svg>
      {shown != null && (
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-tx2">
          <span className="text-tx3">x = {Number(shown.toPrecision(8))}</span>
          {series.map((s) => { const i = xs(s).findIndex((x) => x === shown); return <span key={s.id} style={{ color: s.color }}>{s.name}: {i >= 0 ? (s.ys[i] == null ? 'Unavailable' : s.ys[i] === 0 && log ? '0 (outside log scale)' : yFmt(s.ys[i]!)) : '—'}</span> })}
        </div>
      )}
    </div>
  )
}

export function LegendToggle({ items, visible, toggle }: { items: { id: string; name: string; color: string; dash?: string }[]; visible: Set<string>; toggle: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((m) => (
        <button key={m.id} aria-pressed={visible.has(m.id)} onClick={() => toggle(m.id)} className={cn('flex items-center gap-2 rounded border border-line px-2 py-1 text-xs', !visible.has(m.id) && 'opacity-40')}>
          <svg width="22" height="6"><line x1="0" x2="22" y1="3" y2="3" stroke={m.color} strokeWidth="2.5" strokeDasharray={m.dash} /></svg>{m.name}
        </button>
      ))}
    </div>
  )
}
