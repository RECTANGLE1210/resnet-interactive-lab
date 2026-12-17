import { useEffect, type ReactNode } from 'react'
import { Btn, Seg } from '../controls/Controls'
import { MODELS, type Depth, type ModelId } from '../../lib/data/modelIds'
import { Disclosure } from './Panels'

export function ExploreFurther({ children, title = 'Explore further' }: { children: ReactNode; title?: string }) {
  return <div className="mt-10"><Disclosure title={title}>{children}</Disclosure></div>
}

export function DepthSelector({ value, onChange }: { value: Depth; onChange: (depth: Depth) => void }) {
  return <Seg label="Network depth" value={value} onChange={onChange} options={[{ v: 20, l: '20 layers' }, { v: 56, l: '56 layers' }]} />
}

export function RecordedPlayback({ epochs, epoch, setEpoch, playing, setPlaying }: {
  epochs: number[]; epoch: number; setEpoch: (epoch: number) => void; playing: boolean; setPlaying: (active: boolean) => void;
}) {
  const index = Math.max(0, epochs.indexOf(epoch))
  const next = epochs[index + 1]
  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      if (next === undefined) setPlaying(false)
      else setEpoch(next)
    }, 120)
    return () => window.clearTimeout(timer)
  }, [playing, next, setEpoch, setPlaying])
  return <div className="mt-3 flex flex-wrap items-center gap-3">
    <Btn onClick={() => {
      if (!playing && next === undefined) setEpoch(epochs[0])
      setPlaying(!playing)
    }}>{playing ? 'Pause' : 'Play history'}</Btn>
    <Btn onClick={() => { setPlaying(false); setEpoch(epochs[0]) }}>Restart</Btn>
    <input type="range" className="min-w-24 flex-1" aria-label="Epoch" aria-valuetext={'Epoch ' + epoch}
      min={0} max={epochs.length - 1} value={index} onChange={(event) => setEpoch(epochs[Number(event.target.value)])} />
    <output className="text-sm font-medium">Epoch {epoch}</output>
  </div>
}

export function ModelLegend({ models }: { models: ModelId[] }) {
  return <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold">{models.map((model) => <span key={model} className="inline-flex items-center gap-2">
    <svg width="24" height="8" aria-hidden="true"><line x1="0" y1="4" x2="24" y2="4" stroke={MODELS[model].color} strokeWidth="3" strokeDasharray={MODELS[model].dash} /></svg>
    {MODELS[model].name}
  </span>)}</div>
}
