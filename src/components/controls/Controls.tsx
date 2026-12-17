import { useEffect, type ReactNode } from 'react'
import { isTemporal, type Coverage } from '../../lib/data/capabilities'
import { MODELS, MODEL_IDS, type Depth, type ModelId } from '../../lib/data/modelIds'
import { cn } from '../layout/Panels'

export function Seg<T extends string | number>({ value, onChange, options, label, hideLabel }: {
  value: T; onChange: (value: T) => void; options: { v: T; l: ReactNode }[]; label: string; hideLabel?: boolean;
}) {
  return <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
    {!hideLabel && <span className="text-sm text-tx2">{label}</span>}
    <div role="group" aria-label={label} className="flex flex-wrap rounded-[5px] bg-surf2 p-[3px]">
      {options.map((option) => <button key={String(option.v)} type="button" aria-pressed={option.v === value} onClick={() => onChange(option.v)}
        className="min-h-8 rounded-[3px] px-3 text-sm text-tx2 transition-colors duration-150 hover:text-tx aria-pressed:bg-surf aria-pressed:font-medium aria-pressed:text-tx aria-pressed:shadow-[0_0_0_1px_var(--color-edge)]">
        {option.l}
      </button>)}
    </div>
  </div>
}

export function DepthSelector({ value, onChange }: { value: Depth; onChange: (depth: Depth) => void }) {
  return <Seg label="Network depth" value={value} onChange={onChange} options={[{ v: 20, l: '20 layers' }, { v: 56, l: '56 layers' }]} />
}

export function ModelSelect({ value, onChange, label = 'Network' }: { value: ModelId; onChange: (model: ModelId) => void; label?: string }) {
  return <Seg label={label} value={value} onChange={onChange} options={MODEL_IDS.map((id) => ({ v: id, l: <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: MODELS[id].color }} />{MODELS[id].name}</span> }))} />
}

export function Btn({ children, onClick, primary, disabled, className, label }: { children: ReactNode; onClick?: () => void; primary?: boolean; disabled?: boolean; className?: string; label?: string }) {
  return <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
    className={cn('inline-flex min-h-9 items-center justify-center gap-2 rounded-[5px] border px-3.5 text-sm font-medium transition-colors duration-150 disabled:opacity-40',
      primary ? 'border-tx bg-tx text-white enabled:hover:bg-[#3a414c]' : 'border-edge bg-surf text-tx enabled:hover:border-tx3', className)}>{children}</button>
}

export function Switch({ checked, onChange, children, disabled, label }: { checked: boolean; onChange: (checked: boolean) => void; children?: ReactNode; disabled?: boolean; label?: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
    className="group inline-flex min-h-9 items-center gap-2.5 text-left text-sm font-medium disabled:opacity-45">
    <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-tx3 transition-colors duration-150 group-aria-checked:bg-tx">
      <span className="absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white transition-transform duration-150 group-aria-checked:translate-x-5" />
    </span>
    {children}
  </button>
}

const PlayIcon = () => <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 1L11 6L2 11Z" fill="currentColor" /></svg>
const PauseIcon = () => <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 1H5V11H2ZM7 1H10V11H7Z" fill="currentColor" /></svg>

/**
 * Epoch slider and replay for measurements with a real history.
 * A final-only or missing measurement renders no temporal control at all.
 */
export function EpochControl({ coverage, epoch, setEpoch, playing, setPlaying, label = 'Epoch', replay }: {
  coverage: Coverage; epoch: number; setEpoch: (epoch: number) => void;
  playing: boolean; setPlaying: (playing: boolean) => void; label?: string; replay: string;
}) {
  const epochs = isTemporal(coverage) ? coverage.epochs : []
  const index = Math.max(0, epochs.indexOf(epoch))
  const next = epochs[index + 1]
  const active = playing && epochs.length > 0
  const pace = epochs.length > 60 ? 70 : 320
  useEffect(() => {
    if (!active) return
    const timer = window.setTimeout(() => {
      if (next === undefined) setPlaying(false)
      else setEpoch(next)
    }, pace)
    return () => window.clearTimeout(timer)
  }, [active, next, setEpoch, setPlaying, pace])
  if (!isTemporal(coverage)) return null
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
    <Btn onClick={() => {
      if (!playing && next === undefined) setEpoch(epochs[0])
      setPlaying(!playing)
    }}>{playing ? <><PauseIcon />Pause</> : <><PlayIcon />{replay}</>}</Btn>
    <Btn onClick={() => { setPlaying(false); setEpoch(epochs[0]) }}>Restart</Btn>
    <label className="flex min-w-48 flex-1 items-center gap-3">
      <span className="text-sm text-tx2">{label}</span>
      <input type="range" className="min-w-0 flex-1" aria-label={label} aria-valuetext={'Epoch ' + epoch}
        min={0} max={epochs.length - 1} value={index} onChange={(event) => { setPlaying(false); setEpoch(epochs[Number(event.target.value)]) }} />
      <output className="w-9 text-right text-base font-medium">{epoch}</output>
    </label>
    {coverage.kind === 'snapshots' && <p className="w-full text-sm text-tx3">Measured at {epochs.length} of the recorded epochs. The slider stops only at those.</p>}
  </div>
}

export function ModelKey({ models }: { models: readonly ModelId[] }) {
  return <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">{models.map((model) => <span key={model} className="inline-flex items-center gap-2">
    <svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke={MODELS[model].color} strokeWidth="2.5" strokeDasharray={MODELS[model].dash} /></svg>
    {MODELS[model].name}
  </span>)}</div>
}
