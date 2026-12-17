import { useState, Fragment } from 'react'
import { ModelSelect, Seg } from '../../components/controls/Controls'
import { magnitude, rgb } from '../../components/charts/Heatmap'
import { normalizeRow } from '../../lib/data/adapters/experiment'
import type { ModelId } from '../../lib/data/modelIds'

export function Confusion({ matrices, classes, initial }: { matrices: Record<ModelId, number[][]>; classes: string[]; initial: ModelId }) {
  const [model, setModel] = useState<ModelId>(initial)
  const [mode, setMode] = useState<'counts' | 'normalized'>('counts')
  const [cell, setCell] = useState<[number, number] | null>(null)
  const matrix = matrices[model]
  const normalized = matrix.map(normalizeRow)
  const selected = cell ? { truth: classes[cell[0]], predicted: classes[cell[1]], count: matrix[cell[0]][cell[1]], percent: normalized[cell[0]][cell[1]] } : null
  return <div className="max-w-[860px]">
    <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2"><ModelSelect value={model} onChange={(id) => { setModel(id); setCell(null) }} />
      <Seg value={mode} label="Show" onChange={setMode} options={[{ v: 'counts', l: 'Counts' }, { v: 'normalized', l: 'Row percentages' }]} /></div>
    <p className="mb-3 text-sm text-tx2">Rows are true classes and columns are predictions. The diagonal holds the correct ones.</p>
    <div className="overflow-x-auto">
      <div className="grid min-w-[620px] gap-[2px] text-xs" style={{ gridTemplateColumns: '86px repeat(10,minmax(0,1fr))' }}>
        <div />{classes.map((name) => <span key={name} className="truncate pb-1 text-center text-tx2" title={name}><span className="sm:hidden">{name.slice(0, 4)}</span><span className="hidden sm:inline">{name}</span></span>)}
        {matrix.map((row, i) => <Fragment key={classes[i]}>
          <span className="self-center pr-2 text-right text-tx2">{classes[i]}</span>
          {row.map((count, j) => {
            const percent = normalized[i][j]
            const level = Math.sqrt((percent ?? 0) / 100) * 0.88
            return <button key={classes[j]} type="button" aria-label={'True ' + classes[i] + ', predicted ' + classes[j] + ', ' + count + ' images'} aria-pressed={cell?.[0] === i && cell?.[1] === j}
              onClick={() => setCell([i, j])} onMouseEnter={() => setCell([i, j])} onFocus={() => setCell([i, j])}
              className="h-9 aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-tx"
              style={{ background: rgb(magnitude(level)), color: level > 0.45 ? '#fff' : 'var(--color-tx)' }}>
              {mode === 'counts' ? count : percent === null ? '' : percent.toFixed(1)}
            </button>
          })}
        </Fragment>)}
      </div>
    </div>
    <p aria-live="polite" className="mt-3 text-sm text-tx2">{selected ? <>{selected.count} {selected.truth} images were predicted as {selected.predicted}, {selected.percent?.toFixed(2) ?? 'unavailable'}% of that class.</> : 'Point at a cell to read it.'}</p>
  </div>
}
