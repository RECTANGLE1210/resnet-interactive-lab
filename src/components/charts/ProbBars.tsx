import { formatProbability } from '../../lib/data/adapters/experiment'
import { cn } from '../layout/Panels'

export function ProbBars({ probs, names, highlight, trueIdx, top }: { probs: number[]; names: string[]; highlight?: number; trueIdx?: number; top?: number }) {
  const order = names.map((_, i) => i)
  if (top) order.sort((a, b) => probs[b] - probs[a])
  return (
    <div className="space-y-1" role="list">
      {order.slice(0, top ?? order.length).map((i) => (
        <div key={names[i]} role="listitem" className="flex items-center gap-2 text-xs">
          <span className={cn('w-20 shrink-0', i === highlight ? 'text-tx' : 'text-tx3')}>{names[i]}{i === trueIdx ? ' ✓' : ''}</span>
          <div className="h-3 flex-1 rounded-sm bg-bg"><div className="h-full rounded-sm transition-all duration-200" style={{ width: `${probs[i] * 100}%`, background: i === highlight ? '#334155' : '#64748b' }} /></div>
          <span className="min-w-16 shrink-0 text-right font-mono text-tx2">{formatProbability(probs[i])}</span>
        </div>
      ))}
    </div>
  )
}
