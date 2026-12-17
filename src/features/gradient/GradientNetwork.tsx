import { useState } from 'react'
import { Btn } from '../../components/controls/Controls'
import { Panel } from '../../components/layout/Panels'
import { Legend, rgb, viridis } from '../../components/charts/Heatmap'
import { MODELS, type ModelId } from '../../lib/data/modelIds'
import type { Layer } from '../../types/experiments'

const stages = ['stem', 'stage1', 'stage2', 'stage3'] as const
type Stage = (typeof stages)[number]

export function GradientNetwork({ models, layers, selected, values, choose, log }: {
  models: ModelId[]; layers: Layer[]; selected: string; values: (id: ModelId, layer: string) => number | null;
  choose: (layer: string) => void; log: boolean;
}) {
  const [collapsed, setCollapsed] = useState<Stage[]>([])
  const [zoom, setZoom] = useState(1)
  const [animate, setAnimate] = useState(false)
  const visible = layers.filter((layer) => !collapsed.includes(layer.stage))
  const step = (layers.length > 30 ? 18 : 28) * zoom
  const data = models.flatMap((model) => layers.map((layer) => values(model, layer.layer_id))).filter((n): n is number => n !== null)
  const lo = data.length ? Math.min(...data) : 0
  const hi = data.length ? Math.max(...data) : 1
  return <Panel note="Gray marks an unavailable value or a zero outside the logarithmic scale.">
    <details className="mb-3 text-sm text-tx2"><summary className="cursor-pointer py-1">Diagram controls</summary><div className="mt-2 flex flex-wrap gap-2">
    <Btn onClick={() => setAnimate(!animate)}>{animate ? 'Pause flow' : 'Animate flow'}</Btn>
    <Btn title="Zoom network in" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)}>Zoom in</Btn>
    <Btn title="Zoom network out" disabled={zoom <= 0.5} onClick={() => setZoom(zoom - 0.5)}>Zoom out</Btn>
    </div><p>Moving dashes illustrate a backward path.</p></details>
    <div className="mb-3 flex flex-wrap items-center gap-1">{stages.map((stage) => <button key={stage} className="rounded border border-line px-2 py-1 text-xs" aria-expanded={!collapsed.includes(stage)}
      onClick={() => setCollapsed((old) => old.includes(stage) ? old.filter((value) => value !== stage) : [...old, stage])}>{stage === 'stem' ? 'Stem' : 'Stage ' + stage.at(-1)}</button>)}</div>
    {models.map((model) => <div key={model} className="mb-2">
      <div className="font-mono text-sm" style={{ color: MODELS[model].color }}>{MODELS[model].name} · {layers.length} {layers[0]?.kind === 'block' ? 'blocks' : 'convolutions'}</div>
      <div className="flex justify-between text-xs text-tx2"><span>Input</span><span>Output</span></div>
      <div className="overflow-x-auto" tabIndex={0} aria-label={MODELS[model].name + ' scrollable network'}>
        <svg width={Math.max(320, visible.length * step + 85)} height="92" aria-label={MODELS[model].name + ' measured layers'} role="group">
          {visible.map((layer, i) => {
            const x = 10 + step * i
            const value = values(model, layer.layer_id)
            const sel = selected === layer.layer_id
            const fill = value === null ? '#cbd5e1' : rgb(viridis((value - lo) / (hi - lo || 1)))
            const blockStart = layer.kind === 'block' || layer.layer_id.endsWith('.conv1')
            const transition = /^layer[23]\.0(?:\.conv1)?$/.test(layer.layer_id)
            const endX = x + (layer.kind === 'block' ? step : 2 * step) - 3
            return <g key={layer.layer_id} role="button" tabIndex={0} aria-pressed={sel} aria-label={MODELS[model].name + ' ' + layer.layer_id}
              onClick={() => choose(layer.layer_id)} onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(layer.layer_id) }
              }} className="cursor-pointer">
              <title>{layer.layer_id} · {layer.shape.join(' × ')} · {value?.toPrecision(5) ?? 'Unavailable'}{log && value !== null ? ' (log10)' : ''}</title>
              <rect x={x} y="33" width={step - 3} height="32" rx="2" fill={fill} stroke={sel ? '#0f172a' : 'none'} strokeWidth="2" />
              {MODELS[model].skip && blockStart && <path d={'M' + x + ' 32 C' + x + ' 5 ' + endX + ' 5 ' + endX + ' 32'} fill="none" stroke="#2563eb" strokeWidth="1.6" strokeDasharray={transition ? '3 3' : undefined} className={animate && !transition ? 'flowback' : undefined}><title>{transition ? 'Shape-compatible shortcut' : 'Identity shortcut'}</title></path>}
              {sel && <text x={Math.max(10, x - 8)} y="84" fontSize="11" fill="#0f172a" fontFamily="JetBrains Mono">{layer.layer_id}</text>}
            </g>
          })}
        </svg>
      </div>
    </div>)}
    <p className="mb-2 text-xs font-medium text-tx2">← Backpropagation</p>
    <Legend label={log ? 'Gradient magnitude · log₁₀ scale' : 'Gradient magnitude · linear scale'} min={data.length ? lo.toPrecision(3) : 'Unavailable'} max={data.length ? hi.toPrecision(3) : 'Unavailable'} />
  </Panel>
}
