import { useWidth } from '../../hooks/useWidth'
import { percentage, ratio } from '../../lib/format'
import { linearTicks } from '../../lib/scale'
import { MODELS, modelOf, type Depth, type ModelId } from '../../lib/data/modelIds'
import type { ModelSummary } from '../../types/experiments'

const FAMILIES = [{ skip: false, title: 'Plain networks' }, { skip: true, title: 'Residual networks' }]
const DEPTHS: Depth[] = [20, 56]

/** Number of misclassified images behind a recorded error rate. */
export const mistakes = ({ error, n }: { error: number; n: number }) => Math.round(error * n / 100)

/** Final training error of all four networks. One evaluation per model, so there is nothing to play back. */
export function FinalTrainingError({ summaries }: { summaries: ModelSummary[] }) {
  const of = (id: ModelId) => summaries.find((row) => row.model === id)!
  const largest = Math.max(...summaries.map((row) => row.final_train.error))
  const total = summaries[0].final_train.n.toLocaleString('en-US')
  return <div className="space-y-7" role="group" aria-label="Final training error of four networks">
    {FAMILIES.map(({ skip, title }) => {
      const [shallow, deep] = DEPTHS.map((depth) => of(modelOf(skip, depth)))
      const grew = deep.final_train.error > shallow.final_train.error
      return <div key={title} className="grid gap-x-8 gap-y-2 md:grid-cols-[minmax(0,1fr)_15rem]">
        <div>
          <h2 className="mb-2 text-lg" style={{ color: MODELS[deep.model].ink }}>{title}</h2>
          <dl className="space-y-2">{[shallow, deep].map((row) => <div key={row.model} className="grid grid-cols-[4.8rem_minmax(0,1fr)] items-center gap-3">
            <dt className="text-sm text-tx2">{row.depth} layers</dt>
            <dd className="flex items-center gap-3" data-testid={row.model + '-final-train'}>
              <span aria-hidden="true" className="h-8 shrink-0 rounded-r-[3px]" style={{ width: `max(2px, calc((100% - 9rem) * ${row.final_train.error / largest}))`, background: MODELS[row.model].color, opacity: row.depth === 20 ? 0.62 : 1 }} />
              <span className="whitespace-nowrap leading-tight"><span className="text-lg font-semibold">{percentage(row.final_train.error)}</span>
                <span className="block text-[13px] text-tx3">{mistakes(row.final_train).toLocaleString('en-US')} images wrong</span></span>
            </dd>
          </div>)}</dl>
        </div>
        <p className="self-center border-l-2 pl-4 text-[15px] leading-snug text-tx2" style={{ borderColor: MODELS[deep.model].color }}>
          With 56 layers, the error is <strong className="text-tx">{ratio(deep.final_train.error, shallow.final_train.error)} times {grew ? 'higher' : 'lower'}</strong> than with 20.</p>
      </div>
    })}
    <p className="text-sm text-tx3">Share of the {total} training images each finished network still gets wrong. Bars start at zero.</p>
  </div>
}

/** Final test accuracy as one arrow per family, from 20 to 56 layers. */
export function FinalTestAccuracy({ summaries }: { summaries: ModelSummary[] }) {
  const [ref, width] = useWidth(640)
  const of = (id: ModelId) => summaries.find((row) => row.model === id)!.final_test.accuracy
  const scores = summaries.map((row) => row.final_test.accuracy)
  const low = Math.floor(Math.min(...scores) - 1)
  const high = Math.ceil(Math.max(...scores) + 0.6)
  const left = width < 520 ? 56 : 120
  const right = 26
  const X = (value: number) => left + (value - low) / (high - low) * (width - left - right)
  const height = 232
  return <div ref={ref}>
    <svg width={width} height={height} className="block max-w-full" role="img" aria-label={'Final test accuracy. ' + summaries.map((row) => MODELS[row.model].name + ' ' + row.final_test.accuracy.toFixed(2) + '%').join(', ')}>
      {linearTicks(low, high, width < 520 ? 4 : 7).map((tick) => <g key={tick}><line x1={X(tick)} x2={X(tick)} y1="14" y2={height - 48} stroke="var(--color-line)" /><text x={X(tick)} y={height - 30} textAnchor="middle" fontSize="12" fill="var(--color-tx3)">{tick}%</text></g>)}
      <text x={left + (width - left - right) / 2} y={height - 8} textAnchor="middle" fontSize="13" fill="var(--color-tx2)">Test accuracy, axis starts at {low}%</text>
      {FAMILIES.map(({ skip, title }, index) => {
        const [shallow, deep] = DEPTHS.map((depth) => modelOf(skip, depth))
        const y = 52 + index * 82
        const direction = Math.sign(of(deep) - of(shallow))
        const { color, ink } = MODELS[deep]
        const label = (id: ModelId, dy: number) => <text x={X(of(id))} y={y + dy} textAnchor="middle" fontSize="13" fill="var(--color-tx2)" data-testid={id + '-final-test'}>
          {MODELS[id].depth} layers <tspan fontWeight="600" fill="var(--color-tx)">{of(id).toFixed(2)}%</tspan></text>
        return <g key={title}>
          <text x={0} y={y + 5} fontSize="14" fontWeight="500" fill={ink}>{title.split(' ')[0]}</text>
          <path d={`M${X(of(shallow))} ${y}H${X(of(deep)) - direction * 12}`} stroke={color} strokeWidth="2.5" />
          <path d={`M${X(of(deep)) - direction * 18} ${y - 6}L${X(of(deep)) - direction * 9} ${y}L${X(of(deep)) - direction * 18} ${y + 6}`} fill="none" stroke={color} strokeWidth="2.5" />
          <circle cx={X(of(shallow))} cy={y} r="6" fill="var(--color-surf)" stroke={color} strokeWidth="2.5" />
          <circle cx={X(of(deep))} cy={y} r="7" fill={color} />
          {label(shallow, -15)}{label(deep, 25)}
        </g>
      })}
    </svg>
  </div>
}
