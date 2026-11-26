import { useMemo, useState } from 'react'
import { useApp } from '../app/AppProvider'
import { LegendToggle, LineChart } from '../components/charts/LineChart'
import { Btn, EpochSlider, Seg } from '../components/controls/Controls'
import { Empty, Insight, PageHead, Panel, SectionTitle, Stat, Tensor, Toolbar } from '../components/layout/Panels'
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
  const [data, retry] = useResource('degradation', async () => {
    const [history, summaries, catalog, confusion] = await Promise.all([
      repository.getTrainingHistory(), repository.getModelSummaries(), repository.getLayerCatalog(), repository.getConfusionMatrices(),
    ])
    return { history, summaries, catalog, confusion }
  })
  return <>
    <PageHead lab="LAB 01 — DEPTH & DEGRADATION" title="Does Going Deeper Always Help?" sub="Compare optimization and classification performance across four networks with and without residual connections." />
    <DataState resource={data} retry={retry}>{({ history, summaries, catalog, confusion }) => <>
      <Degradation history={history} summaries={summaries} catalog={catalog} />
      <div className="mt-4"><Confusion {...confusion} initial="ResNet56" /></div>
    </>}</DataState>
  </>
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
