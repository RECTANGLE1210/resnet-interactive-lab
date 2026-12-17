import { probability } from '../../lib/format'
import { cn } from '../layout/Panels'

/** All ten class probabilities. With `before`, the original value stays visible as an outline. */
export function ProbBars({ probs, names, predicted, truth, before }: { probs: number[]; names: string[]; predicted: number; truth: number; before?: number[] }) {
  return <ul className="space-y-[3px]">
    {names.map((name, index) => {
      const now = probs[index]
      const old = before?.[index]
      const moved = old !== undefined && Math.abs(now - old) >= 0.005
      return <li key={name} className="grid grid-cols-[5.2rem_minmax(0,1fr)_4rem] items-center gap-2 text-[13px] leading-[1.4]">
        <span className={cn('whitespace-nowrap', index === predicted ? 'font-semibold' : 'text-tx2')}>{name}{index === truth && <span className="font-normal text-tx3"> (true)</span>}</span>
        <span className="relative h-3.5 bg-surf2" aria-hidden="true">
          <span className="absolute inset-y-0 left-0 transition-[width] duration-200" style={{ width: now * 100 + '%', background: index === predicted ? 'var(--color-tx)' : '#8c95a0' }} />
          {old !== undefined && old >= 0.005 && <span className="absolute inset-y-0 left-0 border border-dashed border-tx3" style={{ width: old * 100 + '%' }} />}
        </span>
        <span className={cn('text-right', moved ? 'font-semibold' : 'text-tx2')} title={now * 100 + '%'}>{probability(now)}</span>
      </li>
    })}
  </ul>
}
