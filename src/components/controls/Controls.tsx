import { useEffect, useState, type ReactNode } from 'react'
import { MODELS, type ModelId } from '../../lib/data/modelIds'
import { cn } from '../layout/Panels'

export function Seg<T extends string | number>({ value, onChange, options, label, disabled, why }: { value: T; onChange: (v: T) => void; options: { v: T; l: ReactNode; color?: string }[]; label?: string; disabled?: boolean; why?: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" title={disabled ? why : undefined}>
      {label && <span className="text-sm text-tx2">{label}</span>}
      <div role="group" aria-label={label} className={cn('flex flex-wrap rounded-md border border-line bg-bg p-0.5', disabled && 'opacity-40')}>
        {options.map((o) => (
          <button key={String(o.v)} disabled={disabled} aria-pressed={o.v === value} onClick={() => onChange(o.v)}
            className={cn('min-h-9 rounded px-2.5 py-1 text-sm transition-colors', o.v === value ? 'bg-resnet-surface font-semibold text-r56' : 'text-tx2 hover:text-tx')}
            style={o.v === value && o.color ? { boxShadow: `inset 0 -2px 0 ${o.color}` } : undefined}>
            {o.l}
          </button>
        ))}
      </div>
    </div>
  )
}

export function ModelSelect({ value, onChange, ids }: { value: ModelId; onChange: (m: ModelId) => void; ids?: ModelId[] }) {
  return <Seg label="Model" value={value} onChange={onChange} options={(ids ?? (Object.keys(MODELS) as ModelId[])).map((m) => ({ v: m, color: MODELS[m].color, l: <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full" style={{ background: MODELS[m].color }} />{MODELS[m].name}</span> }))} />
}
export function Btn({ children, onClick, primary, disabled, className, title }: { children: ReactNode; onClick?: () => void; primary?: boolean; disabled?: boolean; className?: string; title?: string }) {
  return <button title={title} disabled={disabled} onClick={onClick} className={cn('min-h-10 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-40', primary ? 'border-r56 bg-r56 text-white hover:bg-r20' : 'border-line bg-surf2 text-tx hover:border-tx3', className)}>{children}</button>
}

export function EpochSlider({ value, onChange, min = 1, max = 182, playing, setPlaying }: { value: number; onChange: (n: number) => void; min?: number; max?: number; playing?: boolean; setPlaying?: (b: boolean) => void }) {
  const [speed, setSpeed] = useState(1)
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => onChange(value >= max ? min : value + 1), 120 / speed)
    return () => clearInterval(t)
  }, [playing, value, max, min, onChange, speed])
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3">
      {setPlaying && <Btn onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</Btn>}
      <span className="font-mono text-xs text-tx3">epoch</span>
      <input aria-label="Epoch" type="range" min={min} max={max} value={value} onChange={(e) => onChange(+e.target.value)} className="min-w-24 flex-1" />
      <span className="w-10 font-mono text-sm">{value}</span>
      {setPlaying && <Seg value={speed} onChange={setSpeed} options={[0.5, 1, 2].map((v) => ({ v, l: v + '×' }))} />}
    </div>
  )
}
