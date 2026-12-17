import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../app/AppProvider'
import { Heatmap, Legend } from '../components/charts/Heatmap'
import { LineChart } from '../components/charts/LineChart'
import { Btn, ModelSelect, Seg } from '../components/controls/Controls'
import { Empty, Formula, PageHead, Panel, SectionTitle, Tensor, Toolbar } from '../components/layout/Panels'
import { DataState } from '../components/scientific/DataState'
import { GradientNetwork } from '../features/gradient/GradientNetwork'
import { useResource } from '../hooks/useResource'
import { GRADIENT_METRICS, layerSelection, modelLayers, scaledValue, type indexGradients } from '../lib/data/adapters/experiment'
import { repository } from '../lib/data/loader'
import { MODELS, modelOf, type ModelId } from '../lib/data/modelIds'
import type { Layer } from '../types/experiments'
import { DepthSelector, ExploreFurther, ModelLegend, RecordedPlayback } from '../components/layout/Learning'
import { InteractiveResidualBlock } from '../components/network/ResidualBlock'

type Metric = (typeof GRADIENT_METRICS)[number]['id']
type Lookup = ReturnType<typeof indexGradients>
const format = (value: number | null | undefined) => value == null ? 'Unavailable' : value.toExponential(8)

export default function GradientLab() {
  return <>
    <PageHead lab="Experiment 02 · Gradient Flow" title="How does learning reach the earlier layers?" sub="During backpropagation, gradients travel from the output toward earlier layers. Select a layer to compare the signals that reach it." />
    <GradientExplorer />
  </>
}

export function GradientExplorer() {
  const [data, retry] = useResource('gradient', async () => Promise.all([
    repository.getGradientProfiles(), repository.getLayerCatalog(), repository.getManifest(),
  ]))
  return <DataState resource={data} retry={retry}>{([find, catalog, manifest]) => <GradientWorkspace find={find} catalog={catalog} maxEpoch={manifest.training.epochs_target} />}</DataState>
}

function GradientWorkspace({ find, catalog, maxEpoch }: { find: Lookup; catalog: Layer[]; maxEpoch: number }) {
  const { s, set, go } = useApp()
  const [metric, setMetric] = useState<Metric>('aL2')
  const [log, setLog] = useState(true)
  const [mode, setMode] = useState<Layer['kind']>(() => s.selectedLayerId?.endsWith('.conv1') || s.selectedLayerId?.endsWith('.conv2') || !s.selectedLayerId?.startsWith('layer') ? 'conv' : 'block')
  const [compare, setCompare] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [hover, setHover] = useState('')
  const [epoch, setEpoch] = useState(find.epochs[0])
  const main = s.model
  const other = modelOf(!MODELS[main].skip, s.depth)
  const models = compare ? [modelOf(false, s.depth), modelOf(true, s.depth)] : [main]
  const field = GRADIENT_METRICS.find((entry) => entry.id === metric)!
  const layers = useMemo(() => modelLayers(catalog, main, mode), [catalog, main, mode])
  const selected = layerSelection(layers, s.selectedLayerId)
  const id = selected?.layer_id
  const pick = (layer: string) => set({ selectedLayerId: layer })
  useEffect(() => { if (id && id !== s.selectedLayerId) set({ selectedLayerId: id }) }, [id, s.selectedLayerId, set])
  const epochs = find.epochs
  const heat = useMemo(() => [...layers].reverse().map((layer) =>
    epochs.map((epoch) => scaledValue(find(main, epoch, layer.layer_id)?.[field.field], log))),
  [layers, epochs, find, main, field, log])
  const heatBounds = useMemo<[number, number] | undefined>(() => {
    const values = heat.flat().filter((v): v is number => v !== null)
    return values.length ? [Math.min(...values), Math.max(...values)] : undefined
  }, [heat])
  if (!selected || !id || !epochs.length) return <Empty />
  const selectedIndex = layers.findIndex((layer) => layer.layer_id === id)
  const inspected = find(main, epoch, id)
  const comparison = find(other, epoch, id)
  const raw = (model: ModelId, layer: string) => find(model, epoch, layer)?.[field.field] ?? null
  const profile = models.map((model) => ({ id: model, ...MODELS[model], ys: layers.map((layer) => raw(model, layer.layer_id)) }))
  const stageStarts = layers.flatMap((layer, index) => !index || layer.stage !== layers[index - 1].stage ? [index] : [])
  return <>
    <Toolbar><DepthSelector value={s.depth} onChange={(depth) => { set({ depth }); setHover('') }} /></Toolbar>
    <p className="mb-2 text-sm text-tx2">Select a layer in either network. Both rows use the same gradient magnitude scale.</p>
        <GradientNetwork key={s.depth + mode} models={models} layers={layers} selected={id} values={(model, layer) => scaledValue(raw(model, layer), log)} choose={pick} log={log} />

    <RecordedPlayback epochs={epochs} epoch={epoch} setEpoch={setEpoch} playing={playing} setPlaying={setPlaying} />
    <SectionTitle k="result">What happened?</SectionTitle>
    <div className="max-w-[760px]" aria-live={playing ? 'off' : 'polite'}>
      <p className="font-medium">{id} · {selected.stage} · position {selected.order + 1}</p>
      <p className="text-tx2">At epoch {epoch}, {models.map((model) => MODELS[model].name + ' recorded ' + format(raw(model, id))).join(' and ')} for {field.label.toLowerCase()}. Every snapshot uses the same fixed training batch.</p>
    </div>
    <SectionTitle k="profile">Gradient profile across depth</SectionTitle>
    <div className="mb-3"><ModelLegend models={models} /></div>
        <Panel title={field.label}>
          <LineChart series={profile} x0={0} x1={layers.length - 1} cursor={selectedIndex} onCursor={(index) => pick(layers[index].layer_id)} seps={stageStarts} log={log}
            xLabel="Catalog positions within view" yLabel={field.label + (log ? ' (log scale)' : '')} summary="Measured gradient profile" yFmt={format} />
          <p className="mt-2 text-xs text-tx3">{log ? 'A log scale omits zero and unavailable values.' : 'Unavailable values appear as gaps.'}</p>
        </Panel>

    <SectionTitle k="reason">Why residual connections help</SectionTitle>
    <p className="mb-3 max-w-[760px] text-tx2">A shortcut gives gradients another path back toward earlier layers. Gradient size can change in either direction, so compare the measurements at individual layers.</p>
    <InteractiveResidualBlock />
    <ExploreFurther title="Show mathematics"><Formula caption="Local derivative for an identity shortcut">dy/dx = J_F(x) + I</Formula></ExploreFurther>
    <ExploreFurther>
      <Toolbar>
      <ModelSelect value={main} onChange={(model) => { set({ model }); setHover('') }} />
      <Seg label="Compare" value={compare ? 1 : 0} onChange={(value) => setCompare(Boolean(value))} options={[{ v: 1, l: 'Plain vs ResNet' }, { v: 0, l: 'Single' }]} />
      <Seg label="Metric" value={metric} onChange={setMetric} options={GRADIENT_METRICS.map(({ id, label }) => ({ v: id, l: label }))} />
      <Seg label="Scale" value={log ? 1 : 0} onChange={(value) => { setLog(Boolean(value)); setHover('') }} options={[{ v: 0, l: 'Linear' }, { v: 1, l: 'Log' }]} />
      <Seg label="View" value={mode} onChange={(kind) => { setMode(kind); setHover('') }} options={[{ v: 'conv', l: 'Convolution' }, { v: 'block', l: 'Block' }]} />

      </Toolbar>
        <Panel title="Layer inspector" right={<span className="font-mono text-xs text-tx3">Epoch {epoch}</span>}>
          <label className="block text-xs text-tx2">Layer ID <select aria-label="Measured layer" className="mt-1 w-full rounded border border-line bg-bg p-2 font-mono text-skip" value={id} onChange={(event) => pick(event.target.value)}>{layers.map(({ layer_id }) => <option key={layer_id}>{layer_id}</option>)}</select></label>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm"><dt>Stage</dt><dd>{selected.stage}</dd><dt>Kind</dt><dd>{selected.kind}</dd><dt>Tensor shape</dt><dd><Tensor s={selected.shape} /></dd><dt>Channels</dt><dd>{selected.channels}</dd></dl>
          <div className="overflow-x-auto"><table aria-label="Selected gradient measurements" className="mt-3 w-full text-xs">
            <thead><tr className="text-left"><th>Metric</th><th style={{ color: MODELS[main].color }}>{MODELS[main].name}</th>{compare && <th style={{ color: MODELS[other].color }}>{MODELS[other].name}</th>}</tr></thead>
            <tbody>{GRADIENT_METRICS.map(({ id: metricId, field: key, label }) => <tr key={metricId} className="border-t border-line"><th scope="row" className="py-2 text-left font-normal">{label}</th><td className="font-mono">{format(inspected?.[key])}</td>{compare && <td className="font-mono">{format(comparison?.[key])}</td>}</tr>)}
            <tr className="border-t border-line"><th scope="row" className="py-2 text-left font-normal">Fixed-batch loss</th><td>{format(inspected?.loss_on_fixed_train_batch)}</td>{compare && <td>{format(comparison?.loss_on_fixed_train_batch)}</td>}</tr>
            <tr className="border-t border-line"><th scope="row" className="py-2 text-left font-normal">Batch size</th><td>{inspected?.gradient_batch_size ?? 'Unavailable'}</td>{compare && <td>{comparison?.gradient_batch_size ?? 'Unavailable'}</td>}</tr></tbody>
          </table></div>
          <div className="mt-3 flex flex-wrap gap-2"><Btn disabled={selectedIndex === 0} onClick={() => pick(layers[selectedIndex - 1].layer_id)}>Previous layer</Btn><Btn disabled={selectedIndex === layers.length - 1} onClick={() => pick(layers[selectedIndex + 1].layer_id)}>Next layer</Btn></div>
          <Btn primary className="mt-3 w-full" onClick={() => { set({ selectedImageId: s.selectedImageId || 'test_24' }); go('lab4') }}>Explore this layer’s features</Btn><p className="mt-1 text-xs text-tx3">Feature measurements come from final checkpoint {maxEpoch}.</p>
        </Panel>

    <SectionTitle k="C" sub="Select a colored cell or use the arrow keys to change the shared epoch and layer.">Gradient history heatmap</SectionTitle>
    <Panel title={MODELS[main].name + ' · ' + field.label} note="Dark gray cells indicate missing values or zeros outside the logarithmic display.">
      <div className="flex items-center gap-2"><div className="flex h-60 shrink-0 flex-col justify-between text-xs text-tx3"><span>Output</span><span>Input</span></div>
      <Heatmap data={heat} h={240} range={heatBounds} className="!w-full min-w-0" label="Gradient history grid of epochs and layers"
        selected={[heat.length - 1 - selectedIndex, epochs.indexOf(epoch)]}
        onCell={(row, epoch) => { pick(layers[layers.length - 1 - row].layer_id); setEpoch(epochs[epoch]) }}
        onHover={(r, column) => { const layer = layers[layers.length - 1 - r]; setHover(layer.layer_id + ' · epoch ' + epochs[column] + ' · ' + format(find(main, epochs[column], layer.layer_id)?.[field.field])) }} /></div>
      <div className="mb-2 flex justify-between font-mono text-xs text-tx3"><span>Epoch {epochs[0]}</span><span>{epochs.at(-1)}</span></div>
      <Legend min={heatBounds?.[0].toPrecision(4) ?? 'Unavailable'} max={heatBounds?.[1].toPrecision(4) ?? 'Unavailable'} label={field.label + (log ? ' · log10' : '')} />
      <p className="mt-2 font-mono text-xs text-tx2">{hover || id + ' · epoch ' + epoch + ' · ' + format(raw(main, id))}</p>
    </Panel>


    </ExploreFurther>
  </>
}
