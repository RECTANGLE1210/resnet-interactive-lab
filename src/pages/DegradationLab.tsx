import { useMemo, useState } from 'react'
import { useApp } from '../app/AppProvider'
import { LegendToggle, LineChart } from '../components/charts/LineChart'
import { Btn, EpochSlider, Seg } from '../components/controls/Controls'
import { Empty, Insight, PageHead, Panel, SectionTitle, Stat, Tensor, Toolbar } from '../components/layout/Panels'
import { DepthSelector, ExploreFurther, ModelLegend, RecordedPlayback } from '../components/layout/Learning'
import { ArchDiagram } from '../components/network/ArchDiagram'
import { DataState } from '../components/scientific/DataState'
import { Confusion } from '../features/degradation/Confusion'
import { historyMetrics, learningRateChanges, trainingSeries, type HistoryMetric } from '../features/degradation/training'
import { useResource } from '../hooks/useResource'
import { modelLayers } from '../lib/data/adapters/experiment'
import { repository } from '../lib/data/loader'
import { MODELS, MODEL_IDS, modelOf, type ModelId } from '../lib/data/modelIds'
import type { Layer, ModelSummary, TrainingRecord } from '../types/experiments'

export default function DegradationLab() {
  const [data, retry] = useResource('degradation', () => Promise.all([
    repository.getTrainingHistory(), repository.getModelSummaries(),
  ]))
  return <>
    <PageHead lab="Experiment 01 · Degradation" title="Does a deeper network always perform better?"
      sub="Adding layers increases what a network can represent. Compare how easily plain and residual networks learn at the same depth." />
    <DataState resource={data} retry={retry}>{([history, summaries]) => <TrainingComparison history={history} summaries={summaries} />}</DataState>
  </>
}

function TrainingComparison({ history, summaries }: { history: TrainingRecord[]; summaries: ModelSummary[] }) {
  const { s, set } = useApp()
  const [metric, setMetric] = useState<'training' | 'test'>('training')
  const [playing, setPlaying] = useState(false)
  const ids = [modelOf(false, s.depth), modelOf(true, s.depth)]
  const matched = ids.map((id) => summaries.find((row) => row.model === id)!)
  const curves = trainingSeries(history, ids, 'train_curve_error')
  const epochs = [...new Set(curves.flatMap(({ xs }) => xs))].sort((a, b) => a - b)
  const epoch = epochs.includes(s.epoch) ? s.epoch : epochs[epochs.length - 1]
  const values = matched.map((row, index) => metric === 'test'
    ? (epoch === row.epochs ? row.final_test.accuracy : null)
    : curves[index].ys[curves[index].xs.indexOf(epoch)] ?? null)
  const series = metric === 'training' ? curves : matched.map((row) => ({
    id: row.model, ...MODELS[row.model], xs: [row.epochs], ys: [row.final_test.accuracy],
  }))
  const label = metric === 'training' ? 'Training subset error' : 'Test accuracy'
  const percent = (value: number | null) => value === null ? 'Unavailable' : Number(value.toFixed(4)) + '%'
  if (!epochs.length) return <Empty text="This pair has no recorded training epochs." />
  return <>
    <Toolbar><DepthSelector value={s.depth} onChange={(depth) => { set({ depth }); setPlaying(false) }} /></Toolbar>
    <div className="grid gap-4 lg:grid-cols-2">{matched.map((row, index) => <Panel key={row.model}
      className={row.skip ? 'bg-resnet-surface!' : 'bg-plain-surface!'}
      title={<span style={{ color: MODELS[row.model].color }}>{MODELS[row.model].name}</span>}
      note={row.parameters.toLocaleString() + ' parameters · representative stages'}>
      <NetworkStages skip={row.skip} />
      <div className="mt-2 grid grid-cols-2 gap-3">
        <Stat k={label + ' · epoch ' + epoch} v={<span data-testid={row.model + '-epoch-value'}>{percent(values[index])}</span>} />
        <Stat k="Final test accuracy" v={percent(row.final_test.accuracy)} />
      </div>
    </Panel>)}</div>

    <SectionTitle k="progress" sub="Drag the epoch slider or play the recorded checkpoints.">Training progress</SectionTitle>
    <Panel>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Seg label="Metric" value={metric} onChange={setMetric} options={[{ v: 'training', l: 'Training error' }, { v: 'test', l: 'Test accuracy' }]} />
        <ModelLegend models={ids} />
      </div>
      {metric === 'test' && <p className="mb-3 text-sm text-tx2">The test set was evaluated at the final checkpoint. Earlier epochs have no test accuracy measurement.</p>}
      <LineChart series={series} x0={epochs[0]} x1={epochs.at(-1)} cursor={epoch} onCursor={(value) => set({ epoch: value })}
        xLabel="Epoch" yLabel={label + ' (%)'} summary={label + ' by epoch'} yFmt={(value) => Number(value.toPrecision(5)) + '%'} />
      <RecordedPlayback epochs={epochs} epoch={epoch} setEpoch={(value) => set({ epoch: value })} playing={playing} setPlaying={setPlaying} />
    </Panel>

    <SectionTitle k="observation">What happened?</SectionTitle>
    <p className="max-w-[760px] text-tx2" aria-live={playing ? 'off' : 'polite'}>
      {values[0] === null || values[1] === null
        ? 'A comparison is unavailable at this epoch. Choose a checkpoint with measurements for both models.'
        : <>At epoch {epoch}, {MODELS[ids[0]].name} recorded {percent(values[0])} and {MODELS[ids[1]].name} recorded {percent(values[1])} {label.toLowerCase()}. The difference is {Math.abs(values[0] - values[1]).toFixed(3)} percentage points.</>}
    </p>

    <SectionTitle k="depth" sub="Final training error on the full training split.">What changes with depth?</SectionTitle>
    <div className="max-w-[760px] space-y-3 rounded-lg border border-line bg-surf p-4">{MODEL_IDS.map((id) => {
      const score = summaries.find((row) => row.model === id)!.final_train.error
      const max = Math.max(...summaries.map((row) => row.final_train.error))
      return <div key={id} className="grid grid-cols-[82px_1fr_85px] items-center gap-2 text-sm">
        <span>{MODELS[id].name}</span><div className="h-3 rounded bg-surf2"><div className="h-full rounded" style={{ width: 100 * score / (max || 1) + '%', background: MODELS[id].color }} /></div>
        <span className="text-right font-mono">{percent(score)}</span>
      </div>
    })}</div>
    <p className="mt-3 max-w-[760px] text-tx2">In this run the deeper plain network fit the training set less well. That is optimization degradation. Overfitting concerns a gap between training fit and performance on new data. Shortcuts give the deeper network a path through which it can carry forward what it has already learned.</p>
    <ExploreFurther><AdvancedDegradation history={history} summaries={summaries} /></ExploreFurther>
  </>
}

function NetworkStages({ skip }: { skip: boolean }) {
  const color = skip ? 'var(--color-r56)' : 'var(--color-p56)'
  const stages = ['Input', 'Stem', 'Stage 1', 'Stage 2', 'Stage 3', 'Output']
  return <svg viewBox="0 0 366 67" className="max-h-21 w-full" role="img" aria-label={skip ? 'Representative network stages with residual shortcuts' : 'Representative stages of the plain network'}>
    <path d="M20 39H346" stroke={color} strokeWidth="1.5" />
    {stages.map((label, i) => {
      const x = i * 61 + 3
      return <g key={label}>
        <rect x={x} y="26" width="55" height="26" rx="5" fill="white" stroke={color} />
        <text x={x + 27.5} y="43" textAnchor="middle" fontSize="12" fill="#0f172a">{label}</text>
        {skip && i >= 2 && i <= 4 && <path d={'M' + (x + 2) + ' 26Q' + (x + 27) + ' 1 ' + (x + 53) + ' 26'} stroke={color} strokeDasharray="4 3" fill="none" />}
      </g>
    })}
  </svg>
}

function AdvancedDegradation({ history, summaries }: { history: TrainingRecord[]; summaries: ModelSummary[] }) {
  const [data, retry] = useResource('degradation-details', () => Promise.all([
    repository.getLayerCatalog(), repository.getConfusionMatrices(),
  ]))
  return <DataState resource={data} retry={retry}>{([catalog, confusion]) => <>
    <Degradation history={history} summaries={summaries} catalog={catalog} />
    <div className="mt-4"><Confusion {...confusion} initial="ResNet56" /></div>
  </>}</DataState>
}

function Degradation({ history, summaries, catalog }: { history: TrainingRecord[]; summaries: ModelSummary[]; catalog: Layer[] }) {
  const { s, set, go } = useApp()
  const [mode, setMode] = useState<'same' | 'depth' | 'all'>('same')
  const [family, setFamily] = useState<'plain' | 'residual' | 'compare'>('compare')
  const [metric, setMetric] = useState<HistoryMetric>('train_curve_error')
  const [playing, setPlaying] = useState(false)
  const [hidden, setHidden] = useState(new Set<ModelId>())
  const [block, selectBlock] = useState<number | null>(null)
  const [stage, setStage] = useState<string>('')
  const maxEpoch = Math.max(...summaries.map((model) => model.epochs))
  const [zoom, setZoom] = useState<[number, number]>([1, maxEpoch])
  const epoch = Math.max(1, s.epoch)
  const n = (s.depth - 2) / 6
  const shown = useMemo(() => MODEL_IDS.filter((id) => {
    if (mode === 'all') return true
    const model = MODELS[id]
    return (family === 'compare' || model.skip === (family === 'residual'))
      && (mode === 'depth' || model.depth === s.depth)
  }), [mode, family, s.depth])
  const series = useMemo(() => trainingSeries(history, shown, metric), [history, shown, metric])
  const markers = useMemo(() => [...new Set(shown.flatMap((id) => learningRateChanges(history, id)))], [history, shown])
  const visible = new Set(shown.filter((id) => !hidden.has(id)))
  const label = historyMetrics.find(({ v }) => v === metric)?.l
  const architecture = [modelOf(false, s.depth), modelOf(true, s.depth)]
  const selected = modelLayers(catalog, architecture[1], 'block')[Math.max(0, (block ?? 1) - 1)]
  const toggle = (id: string) => setHidden((old) => {
    const next = new Set(old)
    if (next.has(id as ModelId)) next.delete(id as ModelId)
    else next.add(id as ModelId)
    return next
  })
  return <>
    <Toolbar>
      <Seg label="Depth" value={s.depth} onChange={(depth) => { set({ depth }); setHidden(new Set()); selectBlock(null) }} options={[{ v: 20, l: '20 layers' }, { v: 56, l: '56 layers' }]} />
      <Seg label="Architecture" value={family} onChange={(value) => { setFamily(value); if (value !== 'compare') set({ model: modelOf(value === 'residual', s.depth) }); setHidden(new Set()) }} options={[{ v: 'plain', l: 'Plain' }, { v: 'residual', l: 'Residual' }, { v: 'compare', l: 'Both' }]} />
      <Seg label="Compare" value={mode} onChange={(value) => { setMode(value); setHidden(new Set()) }} options={[{ v: 'same', l: 'Same depth' }, { v: 'depth', l: 'Different depth' }, { v: 'all', l: 'All models' }]} />
      <label className="flex flex-wrap items-center gap-2 text-sm text-tx2">Metric <select aria-label="Training metric" className="rounded border border-line bg-bg p-1" value={metric} onChange={(event) => setMetric(event.target.value as HistoryMetric)}>{historyMetrics.map(({ v, l }) => <option key={v} value={v}>{l}</option>)}</select></label>
      <EpochSlider value={epoch} max={maxEpoch} onChange={(value) => set({ epoch: value })} playing={playing} setPlaying={setPlaying} />
      <Btn onClick={() => { set({ epoch: maxEpoch }); setZoom([1, maxEpoch]); setPlaying(false); setHidden(new Set()); selectBlock(null); setStage('') }}>Reset</Btn>
    </Toolbar>

    <SectionTitle k="A" sub="Two convolutions per block. At stage transitions the shortcut is adapted to the output shape.">Architecture comparison</SectionTitle>
    <div className="grid gap-4 lg:grid-cols-2">{architecture.map((id) => {
      const model = summaries.find((entry) => entry.model === id)!
      const layers = modelLayers(catalog, id, 'block')
      return <Panel key={id} title={<span style={{ color: MODELS[id].color }}>{MODELS[id].name}</span>} right={<span className="font-mono text-xs text-tx3">{n} blocks/stage · {model.parameters.toLocaleString()} params</span>}>
        <div className="overflow-x-auto"><div className={s.depth === 56 ? 'min-w-[660px]' : ''}><ArchDiagram skip={model.skip} n={n} selected={block} onSelect={selectBlock} catalog={layers} /></div></div>
      </Panel>
    })}</div>
    <div className="mt-3 flex flex-wrap gap-2">{['stage1', 'stage2', 'stage3'].map((id) => <Btn key={id} onClick={() => setStage(stage === id ? '' : id)}>{stage === id ? 'Collapse' : 'Expand'} Stage {id.at(-1)}</Btn>)}</div>
    {stage && <div className="mt-2 flex flex-wrap gap-2">{modelLayers(catalog, architecture[1], 'block').map((layer, index) => layer.stage === stage && <Btn key={layer.layer_id} onClick={() => selectBlock(index + 1)}>{layer.layer_id}</Btn>)}</div>}
    {block !== null && selected && <Panel className="mt-3" title={selected.layer_id + ' block inspector'} right={<Btn onClick={() => selectBlock(null)}>Close</Btn>}>
      <div className="grid gap-3 md:grid-cols-2"><div>Plain CNN · Conv → BN → ReLU → Conv → BN → ReLU</div><div>ResNet · Conv → BN → ReLU → Conv → BN → + S(x) → ReLU</div></div>
      <p className="mt-3 text-sm text-tx2">Output <Tensor s={selected.shape} /> · {selected.stage}</p>
    </Panel>}

    <SectionTitle k="B" sub="The training curve uses a fixed subset of 2,048 images and per-epoch validation uses 2,000 images. Full validation was recorded at selected checkpoints.">Training history</SectionTitle>
    <Panel title={label} right={<><Btn disabled={zoom[1] - zoom[0] < 36} onClick={() => setZoom([zoom[0] + 15, zoom[1] - 15])}>Zoom in</Btn><Btn onClick={() => setZoom([1, maxEpoch])}>Reset chart</Btn></>}>
      <LegendToggle items={series} visible={visible} toggle={toggle} />
      {visible.size > 0 ? <LineChart series={series.filter(({ id }) => visible.has(id))} cursor={epoch} onCursor={(value) => set({ epoch: value })} markX={markers} zoom={zoom} x1={maxEpoch} xLabel="Epoch" yLabel={label} summary="Measured training history" yFmt={(value) => value.toPrecision(4)} /> : <Empty text="Select a model in the legend to display its history." />}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{series.map(({ id, name, color, xs, ys }) => <Stat key={id} k={name + ' · epoch ' + epoch} v={ys[xs.indexOf(epoch)]?.toPrecision(6) ?? 'Unavailable'} color={color} />)}</div>
    </Panel>

    <SectionTitle k="C" sub="Final full-split metrics for each recorded model.">Final performance</SectionTitle>
    <Panel note="Generalization gap is final training accuracy minus final test accuracy, in percentage points.">
      <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-sm">
        <thead className="text-left text-tx3"><tr>{['Model', 'Parameters', 'Train loss', 'Train accuracy', 'Train error', 'Val. accuracy', 'Test accuracy', 'Gap'].map((text) => <th key={text} scope="col" className="px-2 py-2">{text}</th>)}</tr></thead>
        <tbody>{summaries.map((model) => <tr key={model.model} className="border-t border-line font-mono [&>td]:px-2 [&>td]:py-2">
          <th scope="row" className="px-2 text-left font-sans" style={{ color: MODELS[model.model].color }}>{MODELS[model.model].name}</th>
          <td>{model.parameters.toLocaleString()}</td><td>{model.final_train.loss.toPrecision(5)}</td><td>{model.final_train.accuracy.toFixed(4)}%</td><td>{model.final_train.error.toFixed(4)}%</td><td>{model.final_val.accuracy.toFixed(2)}%</td><td>{model.final_test.accuracy.toFixed(2)}%</td><td>{(model.final_train.accuracy - model.final_test.accuracy).toFixed(2)} pp</td>
        </tr>)}</tbody></table></div>
    </Panel>
    <div className="mt-3"><Insight>Degradation concerns fitting the training set. Compare final training error for the two plain models, then compare equal-depth plain and residual models to isolate this run’s architecture contrast.</Insight></div>
    <div className="my-4"><Btn primary onClick={() => go('lab2')}>Explore gradients</Btn></div>
  </>
}
