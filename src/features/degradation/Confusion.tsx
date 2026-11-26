import { useState, Fragment } from 'react'
import { ModelSelect, Seg } from '../../components/controls/Controls'
import { viridis, rgb } from '../../components/charts/Heatmap'
import { Panel } from '../../components/layout/Panels'
import { normalizeRow } from '../../lib/data/adapters/experiment'
import type { ModelId } from '../../lib/data/modelIds'

export function Confusion({ matrices, classes, initial }: { matrices: Record<ModelId, number[][]>; classes: string[]; initial: ModelId }) {
  const [model, setModel] = useState<ModelId>(initial)
  const [mode, setMode] = useState<'counts' | 'normalized'>('counts')
  const [cell, setCell] = useState<[number, number] | null>(null)
  const matrix = matrices[model]
  const normalized = matrix.map(normalizeRow)
  const selected = cell ? { truth: classes[cell[0]], predicted: classes[cell[1]], count: matrix[cell[0]][cell[1]], percent: normalized[cell[0]][cell[1]] } : null
  return <Panel title="Confusion matrix" right={<><ModelSelect value={model} onChange={(id) => { setModel(id); setCell(null) }} /><Seg value={mode} label="Display" onChange={setMode} options={[{ v: 'counts', l: 'Counts' }, { v: 'normalized', l: 'Row percentages' }]} /></>}>
    <p className="mb-2 text-xs text-tx2">Test-set counts. Rows are true classes and columns are predicted classes.</p>
    <div className="overflow-x-auto">
      <div className="grid min-w-[560px] gap-px text-[11px]" style={{ gridTemplateColumns: '82px repeat(10,minmax(0,1fr))' }}>
        <div />{classes.map((name) => <span key={name} className="truncate text-center text-tx3" title={name}>{name.slice(0, 4)}</span>)}
        {matrix.map((row, i) => <Fragment key={classes[i]}>
          <span className="self-center pr-1 text-right text-tx3">{classes[i]}</span>
          {row.map((count, j) => {
            const percent = normalized[i][j]
            const description = 'True ' + classes[i] + ', predicted ' + classes[j] + ', ' + count + ' images'
            return <button key={classes[j]} aria-label={description} title={description} aria-pressed={cell?.[0] === i && cell?.[1] === j}
              onClick={() => setCell([i, j])} onMouseEnter={() => setCell([i, j])} onFocus={() => setCell([i, j])}
              className="aspect-square font-mono aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-white"
              style={{ background: rgb(viridis(Math.pow((percent ?? 0) / 100, 0.45))), color: percent !== null && percent > 50 ? '#0b1120' : '#f1f5f9' }}>
              {mode === 'counts' ? count : percent === null ? '—' : percent.toFixed(1) + '%'}
            </button>
          })}
        </Fragment>)}
      </div>
    </div>
    <p aria-live="polite" className="mt-2 font-mono text-xs text-tx2">{selected ? <>True {selected.truth} · predicted {selected.predicted} · {selected.count} images · {selected.percent?.toFixed(2) ?? 'unavailable'}% of row</> : 'Select a cell to inspect its measured count and row percentage.'}</p>
  </Panel>
}
