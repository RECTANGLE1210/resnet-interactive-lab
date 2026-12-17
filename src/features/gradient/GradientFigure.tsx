import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { Legend, magnitude, rgb } from '../../components/charts/Heatmap'
import { useWidth } from '../../hooks/useWidth'
import { scaledValue } from '../../lib/data/adapters/experiment'
import { MODELS, type ModelId } from '../../lib/data/modelIds'
import { compact, powerOfTen } from '../../lib/format'
import { decadeTicks, linearTicks, spread } from '../../lib/scale'
import type { Layer } from '../../types/experiments'

const STAGE_NAMES: Record<Layer['stage'], string> = { stem: 'First', stage1: 'Stage 1', stage2: 'Stage 2', stage3: 'Stage 3' }

/**
 * Two networks and the measured gradient profile on one shared horizontal axis.
 * Both networks use the same color scale and the same vertical scale.
 */
export function GradientFigure({ models, layers, selected, choose, value, domain, log, metricLabel }: {
  models: [ModelId, ModelId]; layers: Layer[]; selected: number; choose: (index: number) => void;
  value: (model: ModelId, layer: Layer) => number | null; domain: [number, number]; log: boolean; metricLabel: string;
}) {
  const [ref, width] = useWidth(900)
  const rows = useRef<(SVGGElement | null)[][]>([[], []])
  const narrow = width < 620
  const left = narrow ? 42 : 60
  const right = narrow ? 8 : 88
  const gap = narrow ? 5 : 12
  const breaks = layers.filter((layer, i) => i > 0 && layer.stage !== layers[i - 1].stage).length
  const step = (width - left - right - breaks * gap) / layers.length
  const unit = Math.min(step - (step > 16 ? 5 : 2), 58)
  let stageIndex = 0
  const centers = layers.map((layer, i) => {
    if (i > 0 && layer.stage !== layers[i - 1].stage) stageIndex++
    return left + i * step + stageIndex * gap + step / 2
  })
  const blockHeight = 44
  const topRow = 34
  const chart = { top: topRow + blockHeight + 26, height: narrow ? 190 : 176 }
  const bottomRow = chart.top + chart.height + 50
  const height = bottomRow + blockHeight + 54
  const [low, high] = domain
  const Y = (scaled: number) => chart.top + chart.height * (1 - (scaled - low) / (high - low || 1))
  const ticks = log ? decadeTicks(low, high) : linearTicks(low, high, 4)
  const color = (raw: number | null) => {
    const scaled = scaledValue(raw, log)
    return scaled === null ? null : rgb(magnitude((scaled - low) / (high - low || 1)))
  }
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left
    choose(centers.reduce((best, center, i) => Math.abs(center - x) < Math.abs(centers[best] - x) ? i : best, 0))
  }
  const keys = (event: KeyboardEvent, row: number) => {
    const target = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: layers.length - 1 }[event.key]
    if (target === undefined) return
    event.preventDefault()
    const next = Math.max(0, Math.min(layers.length - 1, target))
    choose(next)
    rows.current[row][next]?.focus()
  }
  const ends = models.map((model) => scaledValue(value(model, layers[layers.length - 1]), log))
  const endLabels = spread(ends.map((end) => Y(end ?? low)), 18, chart.top, chart.top + chart.height)
  const stages = layers.flatMap((layer, i) => i === 0 || layer.stage !== layers[i - 1].stage ? [{ stage: layer.stage, from: i, to: i + layers.filter((item) => item.stage === layer.stage).length - 1 }] : [])

  return <div ref={ref}>
    <svg width={width} height={height} className="block max-w-full cursor-pointer select-none" role="group" aria-label={'Measured gradients in ' + models.map((id) => MODELS[id].name).join(' and ')} style={{ touchAction: 'pan-y' }}
      onPointerDown={pick} onPointerMove={(event) => { if (event.buttons === 1) pick(event) }}>
      <defs><pattern id="missing" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--color-surf)" /><line y2="6" stroke="var(--color-edge)" strokeWidth="2" /></pattern></defs>
      {models.map((model, row) => {
        const y = row ? bottomRow : topRow
        const { skip, color: tint, ink, name } = MODELS[model]
        return <g key={model}>
          <text x={left} y={row ? y + blockHeight + 46 : 14} fontSize="15" fontWeight="600" fill={ink}>{name}<tspan fontWeight="400" fontSize="13" fill="var(--color-tx3)">  {skip ? 'with shortcuts' : 'no shortcuts'}</tspan></text>
          <path d={`M${narrow ? left : left - 10} ${y + blockHeight / 2}H${width - right + (narrow ? 0 : 12)}`} stroke={tint} strokeWidth="1.5" />
          {!narrow && <><text x={left - 16} y={y + blockHeight / 2 + 4} textAnchor="end" fontSize="13" fill="var(--color-tx2)">Image</text>
            <text x={width - right + 18} y={y + blockHeight / 2 + 4} fontSize="13" fill="var(--color-tx2)">Loss</text></>}
          {layers.map((layer, i) => {
            const raw = value(model, layer)
            const x = centers[i] - unit / 2
            const active = i === selected
            const arc = y + blockHeight
            const half = step / 2
            return <g key={layer.layer_id} ref={(node) => { rows.current[row][i] = node }} role="button" tabIndex={active ? 0 : -1} aria-pressed={active} className="[&:focus-visible>.ring]:opacity-100"
              aria-label={name + ' ' + layer.layer_id + ', ' + (raw === null ? 'unavailable' : compact(raw))} onFocus={() => { if (i !== selected) choose(i) }} onKeyDown={(event) => keys(event, row)}>
              <rect x={x} y={y} width={unit} height={blockHeight} rx={Math.min(3, unit / 4)} fill={color(raw) ?? 'url(#missing)'} stroke={active ? 'var(--color-tx)' : tint} strokeWidth={active ? 2.5 : 1} />
              <rect className="ring opacity-0" x={x - 4} y={y - 4} width={unit + 8} height={blockHeight + 8} rx="5" fill="none" stroke="var(--color-focus)" strokeWidth="2" />
              {skip && (layer.kind === 'block' || layer.layer_id.endsWith('.conv1')) && <path fill="none" stroke={tint} strokeWidth={narrow ? 1.2 : 1.7}
                d={`M${centers[i] - half} ${y + blockHeight / 2}V${arc + 8}Q${centers[i] - half} ${arc + 16} ${centers[i] - half + 6} ${arc + 16}H${centers[i] + half - 6 + (layer.kind === 'conv' ? step : 0)}Q${centers[i] + half + (layer.kind === 'conv' ? step : 0)} ${arc + 16} ${centers[i] + half + (layer.kind === 'conv' ? step : 0)} ${arc + 8}V${y + blockHeight / 2}`} />}
            </g>
          })}
        </g>
      })}
      <g pointerEvents="none">
        {ticks.map((tick) => <g key={tick}><line x1={left} x2={width - right} y1={Y(tick)} y2={Y(tick)} stroke="var(--color-line)" /><text x={left - 7} y={Y(tick) + 4} textAnchor="end" fontSize="12" fill="var(--color-tx3)">{log ? powerOfTen(tick) : compact(tick)}</text></g>)}
        {stages.map(({ stage, from, to }) => (!narrow || stage !== 'stem') && <text key={stage} x={(centers[from] + centers[to]) / 2} y={chart.top + chart.height + 18} textAnchor="middle" fontSize="13" fill="var(--color-tx3)">{STAGE_NAMES[stage]}</text>)}
        <line x1={centers[selected]} x2={centers[selected]} y1={topRow + blockHeight} y2={bottomRow} stroke="var(--color-tx)" strokeWidth="1.2" />
        {models.map((model, row) => {
          let pen = false
          const d = layers.map((layer, i) => {
            const scaled = scaledValue(value(model, layer), log)
            if (scaled === null) { pen = false; return '' }
            const command = (pen ? 'L' : 'M') + centers[i].toFixed(1) + ' ' + Y(scaled).toFixed(1)
            pen = true
            return command
          }).join('')
          const current = scaledValue(value(model, layers[selected]), log)
          return <g key={model}>
            <path d={d} fill="none" stroke={MODELS[model].color} strokeWidth="2.2" strokeLinejoin="round" data-testid={'profile-' + model} />
            {current !== null && <circle cx={centers[selected]} cy={Y(current)} r="6" fill={MODELS[model].color} stroke="var(--color-surf)" strokeWidth="2" />}
            {!narrow && ends[row] !== null && <text x={width - right + 10} y={endLabels[row] + 4} fontSize="13" fontWeight="500" fill={MODELS[model].ink}>{MODELS[model].name}</text>}
          </g>
        })}
      </g>
    </svg>
    <div className="mt-3 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
      <Legend cmap={magnitude} label={metricLabel + (log ? ', log scale' : '')} min={compact(log ? 10 ** low : low, 1)} max={compact(log ? 10 ** high : high, 2)} />
      <p className="flex items-center gap-2 text-sm text-tx2"><svg width="44" height="10" aria-hidden="true"><path d="M44 5H3M8 1L3 5L8 9" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>Gradients travel from the loss back to the image</p>
    </div>
  </div>
}
