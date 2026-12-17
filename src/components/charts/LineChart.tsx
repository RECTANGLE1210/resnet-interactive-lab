import { useState, type PointerEvent } from 'react'
import { useWidth } from '../../hooks/useWidth'
import { scaledValue } from '../../lib/data/adapters/experiment'
import { compact, powerOfTen } from '../../lib/format'
import { ceilToTick, decadeTicks, linearTicks, spread } from '../../lib/scale'

export type Series = { id: string; name: string; color: string; ink?: string; dash?: string; xs: number[]; ys: (number | null)[] }

export function LineChart({ series, domain, yDomain, height = 360, log = false, cursor, onCursor, marks = [], xLabel, yLabel, unit = '', format = compact, xFormat = String, summary, fade, xTicks }: {
  series: Series[]; domain: [number, number]; yDomain?: [number, number]; height?: number; log?: boolean;
  cursor?: number; onCursor?: (x: number) => void; marks?: { x: number; label: string; short?: string }[];
  xLabel: string; yLabel: string; unit?: string; format?: (value: number) => string; xFormat?: (value: number) => string; summary: string;
  /** Draws the part after the cursor faintly, so a replay reveals recorded values and adds none. */
  fade?: boolean; xTicks?: number[];
}) {
  const [ref, width] = useWidth(600)
  const [hover, setHover] = useState<number | null>(null)
  const narrow = width < 560
  const margin = { left: narrow ? 40 : 52, right: narrow ? 12 : 92, top: 28, bottom: 44 }
  const inner = { width: width - margin.left - margin.right, height: height - margin.top - margin.bottom }
  const [x0, x1] = domain
  const inside = (x: number) => x >= x0 && x <= x1
  const values = series.flatMap((item) => item.ys.filter((_, index) => inside(item.xs[index])).map((value) => scaledValue(value, log))).filter((value): value is number => value !== null)
  let [low, high] = yDomain ?? [0, 1]
  if (!yDomain && values.length) {
    low = log ? Math.floor(Math.min(...values)) : Math.min(0, ...values)
    high = log ? Math.ceil(Math.max(...values)) : ceilToTick(Math.max(...values))
    if (high === low) high = low + 1
  }
  const X = (x: number) => margin.left + (x - x0) / (x1 - x0 || 1) * inner.width
  const Y = (value: number) => margin.top + inner.height * (1 - (value - low) / (high - low))
  const yTicks = log ? decadeTicks(low, high) : linearTicks(low, high)
  const ticks = xTicks ?? linearTicks(x0, x1, narrow ? 4 : 8)
  const positions = [...new Set(series.flatMap((item) => item.xs.filter((x, index) => inside(x) && item.ys[index] !== null)))]
  const nearest = (event: PointerEvent<SVGSVGElement>) => {
    const target = x0 + (event.clientX - event.currentTarget.getBoundingClientRect().left - margin.left) / inner.width * (x1 - x0)
    return positions.reduce((best, x) => Math.abs(x - target) < Math.abs(best - target) ? x : best, positions[0] ?? x0)
  }
  const shown = hover ?? cursor
  const path = (item: Series, test: (x: number) => boolean) => {
    let pen = false
    return item.ys.map((value, index) => {
      const point = scaledValue(value, log)
      if (point === null || !test(item.xs[index])) { pen = false; return '' }
      const command = (pen ? 'L' : 'M') + X(item.xs[index]).toFixed(1) + ' ' + Y(point).toFixed(1)
      pen = true
      return command
    }).join('')
  }
  const named = series.flatMap((item) => {
    for (let index = item.ys.length - 1; index >= 0; index--) {
      const point = scaledValue(item.ys[index], log)
      if (point !== null && inside(item.xs[index])) return [{ item, y: Y(point) }]
    }
    return []
  })
  const labelY = spread(named.map(({ y }) => y), 17, margin.top, margin.top + inner.height)
  const at = (item: Series, x: number) => { const index = item.xs.indexOf(x); return index < 0 ? undefined : item.ys[index] }

  return <div ref={ref} className="w-full">
    <svg width={width} height={height} role="img" aria-label={summary} className={'block max-w-full select-none' + (onCursor ? ' cursor-pointer' : '')} style={{ touchAction: 'pan-y' }}
      onPointerMove={(event) => { const x = nearest(event); setHover(x); if (event.buttons === 1) onCursor?.(x) }}
      onPointerLeave={() => setHover(null)} onPointerDown={(event) => onCursor?.(nearest(event))}>
      <text x={0} y={14} fontSize="13" fill="var(--color-tx2)">{yLabel}</text>
      {yTicks.map((tick) => <g key={tick}>
        <line x1={margin.left} x2={margin.left + inner.width} y1={Y(tick)} y2={Y(tick)} stroke={!log && tick === 0 ? 'var(--color-edge)' : 'var(--color-line)'} />
        <text x={margin.left - 8} y={Y(tick) + 4} textAnchor="end" fontSize="12" fill="var(--color-tx3)">{log ? powerOfTen(tick) : Number(tick.toPrecision(6)) + unit}</text>
      </g>)}
      {ticks.filter(inside).map((tick) => <text key={tick} x={X(tick)} y={height - 24} textAnchor="middle" fontSize="12" fill="var(--color-tx3)">{xFormat(tick)}</text>)}
      <text x={margin.left + inner.width / 2} y={height - 4} textAnchor="middle" fontSize="13" fill="var(--color-tx2)">{xLabel}</text>
      {marks.filter((mark) => inside(mark.x)).map((mark) => <g key={mark.x + mark.label}>
        <line x1={X(mark.x)} x2={X(mark.x)} y1={margin.top} y2={margin.top + inner.height} stroke="var(--color-tx3)" strokeDasharray="2 4" />
        {mark.label && <text x={X(mark.x) + 5} y={margin.top + 11} fontSize="12" fill="var(--color-tx3)">{narrow ? mark.short ?? mark.label : mark.label}</text>}
      </g>)}
      {series.map((item) => <g key={item.id} fill="none" stroke={item.color} strokeWidth="2" strokeLinejoin="round">
        {fade && cursor !== undefined && <path d={path(item, inside)} strokeOpacity="0.22" strokeDasharray={item.dash} />}
        <path d={path(item, (x) => inside(x) && (!fade || cursor === undefined || x <= cursor))} strokeDasharray={item.dash} />
        {positions.length <= 30 && item.ys.map((value, index) => {
          const point = scaledValue(value, log)
          return point === null || !inside(item.xs[index]) ? null : <circle key={item.xs[index]} cx={X(item.xs[index])} cy={Y(point)} r="3" fill={item.color} stroke="var(--color-surf)" strokeWidth="1" />
        })}
      </g>)}
      {!narrow && named.map(({ item }, index) => <text key={item.id} x={margin.left + inner.width + 10} y={labelY[index] + 4} fontSize="13" fontWeight="500" fill={item.ink ?? item.color}>{item.name}</text>)}
      {shown !== undefined && inside(shown) && <g pointerEvents="none">
        <line x1={X(shown)} x2={X(shown)} y1={margin.top} y2={margin.top + inner.height} stroke="var(--color-tx)" strokeOpacity="0.45" />
        {series.map((item) => {
          const point = scaledValue(at(item, shown), log)
          return point === null ? null : <circle key={item.id} cx={X(shown)} cy={Y(point)} r="5" fill={item.color} stroke="var(--color-surf)" strokeWidth="2" />
        })}
      </g>}
    </svg>
    {shown !== undefined && <dl className="mt-2 flex min-h-6 flex-wrap gap-x-6 gap-y-1 text-sm">
      <div className="flex gap-1.5"><dt className="text-tx3">{xLabel}</dt><dd className="font-medium">{xFormat(shown)}</dd></div>
      {series.map((item) => {
        const value = at(item, shown)
        return <div key={item.id} className="flex items-center gap-1.5"><svg width="16" height="6" aria-hidden="true"><line x2="16" y1="3" y2="3" stroke={item.color} strokeWidth="2.5" strokeDasharray={item.dash} /></svg>
          <dt className="text-tx2">{item.name}</dt><dd className="font-medium" data-testid={item.id + '-value'}>{value == null ? 'not measured' : value === 0 && log ? '0, below a log scale' : format(value)}</dd></div>
      })}
    </dl>}
  </div>
}
