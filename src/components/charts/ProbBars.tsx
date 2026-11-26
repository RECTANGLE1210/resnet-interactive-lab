import { formatProbability } from '../../lib/data/adapters/experiment'
import { cn } from '../layout/Panels'

export function ProbBars({ probs, names, highlight, trueIdx }: { probs: number[]; names: string[]; highlight?: number; trueIdx?: number }) {
  return (
    <div className="space-y-1" role="list">
      {names.map((n, i) => (
        <div key={n} role="listitem" className="flex items-center gap-2 text-xs">
          <span className={cn('w-20 shrink-0', i === highlight ? 'text-tx' : 'text-tx3')}>{n}{i === trueIdx ? ' ✓' : ''}</span>
          <div className="h-3 flex-1 rounded-sm bg-bg"><div className="h-full rounded-sm transition-all duration-700" style={{ width: `${probs[i] * 100}%`, background: i === highlight ? '#67e8f9' : '#475569' }} /></div>
          <span className="w-16 text-right font-mono text-tx2">{formatProbability(probs[i])}</span>
        </div>
      ))}
    </div>
  )
}
