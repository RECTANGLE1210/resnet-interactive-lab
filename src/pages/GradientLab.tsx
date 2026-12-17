import { useMemo, useState } from 'react'
import { useApp } from '../app/AppProvider'
import { Heatmap, Legend, magnitude } from '../components/charts/Heatmap'
import { Btn, DepthSelector, EpochControl, Seg } from '../components/controls/Controls'
import { Details, Disclosure, Empty, Figure, Formula, Opening, shapeText } from '../components/layout/Panels'
import { BackwardBlock } from '../components/network/ResidualBlock'
import { DataState } from '../components/scientific/DataState'
import { GradientFigure } from '../features/gradient/GradientFigure'
import { gradientDomain, GRADIENT_START } from '../features/gradient/domain'
import { useResource } from '../hooks/useResource'
import { GRADIENT_METRICS, modelLayers, scaledValue, type indexGradients } from '../lib/data/adapters/experiment'
import { coverageOf, isTemporal, nearestEpoch } from '../lib/data/capabilities'
import { repository } from '../lib/data/loader'
import { MODELS, modelOf, type ModelId } from '../lib/data/modelIds'
import { compact, ratio } from '../lib/format'
import type { Layer } from '../types/experiments'

type Metric = (typeof GRADIENT_METRICS)[number]['id']
type Lookup = ReturnType<typeof indexGradients>
const CHANCE_LOSS = Math.log(10)
const text = (value: number | null | undefined) => value == null ? 'unavailable' : compact(value)

export default function GradientLab() {
  return <>
    <Opening number={2} title="How far does learning travel?" aside={<BackwardBlock />}>
      <p>During training, each layer learns from a gradient: a signal that starts at the loss and is passed back layer by layer. A shortcut gives it a second route that skips the layers.</p>
      <p>The figure below shows recorded gradients. Drag across it to compare any position.</p>
    </Opening>
    <GradientExplorer />
  </>
}

export function GradientExplorer({ compactView = false }: { compactView?: boolean }) {
  const [data, retry] = useResource('gradient', () => Promise.all([repository.getGradientProfiles(), repository.getLayerCatalog()]))
  return <DataState resource={data} retry={retry} height={620}>{([find, catalog]) => <GradientWorkspace find={find} catalog={catalog} compactView={compactView} />}</DataState>
}

function GradientWorkspace({ find, catalog, compactView }: { find: Lookup; catalog: Layer[]; compactView: boolean }) {
  const { depth, setDepth } = useApp()
  const [metric, setMetric] = useState<Metric>('aL2')
  const [log, setLog] = useState(true)
  const [kind, setKind] = useState<Layer['kind']>('block')
  const [playing, setPlaying] = useState(false)
  const [requested, setEpoch] = useState(GRADIENT_START)
  const [layerId, setLayerId] = useState('layer1.0')
  const models: [ModelId, ModelId] = [modelOf(false, depth), modelOf(true, depth)]
  const [plain, residual] = models
  const { field, label } = GRADIENT_METRICS.find((entry) => entry.id === metric)!
  // Both networks of a depth share the same catalog positions, so columns line up one to one.
  const layers = useMemo(() => modelLayers(catalog, models[0]).filter((layer) => layer.kind === kind || layer.layer_id === 'conv1'), [catalog, models[0], kind])
  const coverage = useMemo(() => coverageOf(find.epochs.map((epoch) => ({ epoch, value: find(plain, epoch, 'conv1')?.[field] ?? find(residual, epoch, 'conv1')?.[field] ?? null }))), [find, plain, residual, field])
  const epoch = isTemporal(coverage) ? nearestEpoch(coverage, requested) : 0
  const value = (model: ModelId, layer: Layer) => find(model, epoch, layer.layer_id)?.[field] ?? null
  const typical = useMemo(() => gradientDomain(find, models, layers, field, log), [find, models[0], models[1], layers, field, log])
  const now = models.flatMap((model) => layers.map((layer) => scaledValue(value(model, layer), log))).filter((item): item is number => item !== null)
  const widened = now.some((item) => item > typical[1] || item < typical[0])
  const domain: [number, number] = widened ? [Math.min(typical[0], ...now.map((item) => item - (log ? 0.08 : 0))), Math.max(typical[1], ...now.map((item) => item + (log ? 0.08 : 0)))] : typical
  if (!isTemporal(coverage) || !layers.length) return <Empty />
  const base = layerId.replace(/\.conv[12]$/, '')
  const selected = Math.max(0, layers.findIndex((layer) => layer.layer_id === layerId || layer.layer_id === base || layer.layer_id === layerId + '.conv1'))
  const layer = layers[selected]
  const choose = (index: number) => setLayerId(layers[index].layer_id)
  const [a, b] = models.map((model) => value(model, layer))
  const losses = models.map((model) => find(model, epoch, 'conv1')?.loss_on_fixed_train_batch ?? null)
  const larger = layers.filter((item) => { const [p, r] = models.map((model) => value(model, item)); return p !== null && r !== null && r > p }).length
  const place = layer.layer_id === 'conv1' ? 'First convolution' : (layer.kind === 'block' ? 'Block ' : 'Convolution ') + selected + ' of ' + (layers.length - 1) + ', stage ' + layer.stage.at(-1)
  const loud = losses.findIndex((loss) => loss !== null && loss > 3 * CHANCE_LOSS)
  return <>
    <Figure>
      <div className="mb-4 flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-line pb-4">
        <DepthSelector value={depth} onChange={setDepth} />
        <div className="min-w-0 flex-1 basis-96"><EpochControl coverage={coverage} epoch={epoch} setEpoch={setEpoch} playing={playing} setPlaying={setPlaying} label="Training epoch" replay="Replay across training" /></div>
      </div>
      <GradientFigure models={models} layers={layers} selected={selected} choose={choose} value={value} domain={domain} log={log} metricLabel={'Gradient size (' + label + ')'} />
      {widened && <p className="mt-2 text-sm text-tx2">The scale has been widened to fit this epoch.</p>}
      <div className="mt-5 grid gap-x-10 gap-y-4 border-t border-line pt-4 sm:grid-cols-[16rem_minmax(0,1fr)] lg:grid-cols-[16rem_auto_minmax(0,1fr)]" data-testid="layer-readout">
        <div>
          <p className="font-medium">{place}</p>
          <p className="text-sm text-tx3"><code className="font-mono">{layer.layer_id}</code>, {shapeText(layer.shape)}</p>
          <div className="mt-2 flex gap-2"><Btn label="Previous layer" disabled={selected === 0} onClick={() => choose(selected - 1)}>←</Btn><Btn label="Next layer" disabled={selected === layers.length - 1} onClick={() => choose(selected + 1)}>→</Btn></div>
        </div>
        <dl className="flex gap-8">{models.map((model, i) => <div key={model}><dt className="text-sm" style={{ color: MODELS[model].ink }}>{MODELS[model].name}</dt><dd className="whitespace-nowrap text-2xl font-medium" data-testid={model + '-gradient'}>{text([a, b][i])}</dd></div>)}</dl>
        <div className="space-y-2 text-[15px] leading-relaxed text-tx2 sm:max-lg:col-span-2" aria-live={playing ? 'off' : 'polite'}>
          {a !== null && b !== null && <p>At epoch {epoch}, {b > a ? MODELS[residual].name : MODELS[plain].name} receives the larger gradient here, by a factor of <strong className="font-semibold text-tx">{ratio(a, b)}</strong>. Across the whole network, {MODELS[residual].name}’s is larger at {larger} of {layers.length} positions.</p>}
          {losses[0] !== null && losses[1] !== null && <p>{loud >= 0
            ? <>Treat this epoch with care. {MODELS[models[loud]].name}’s loss on the measured batch is {compact(losses[loud]!)}, while guessing evenly among ten classes gives about 2.3. Very large losses produce very large gradients.</>
            : <>Loss on the measured batch: {compact(losses[0])} and {compact(losses[1])}. {Math.max(...losses as number[]) / Math.min(...losses as number[]) < 1.25 ? 'They are close, so a difference in loss does not explain a difference in gradient size.' : 'A network with a higher loss tends to have larger gradients, so size alone does not show which one learns better.'}</>}</p>}
        </div>
      </div>
    </Figure>
    {!compactView && <>
      <div className="prose-text mt-12 space-y-3">
        <h2 className="text-[1.625rem] text-tx">What to look for</h2>
        <p>Early in training, follow the 56-layer networks toward the image. Their losses are nearly equal, yet the gradient reaching the first blocks is several times smaller in the plain network. With 20 layers, the plain network shows no such gap.</p>
        <p>The picture changes later. Plain-56 keeps a higher loss, so its gradients often become the larger ones. A shortcut adds a route for the gradient. It does not promise a large gradient at every layer and every epoch.</p>
      </div>
      <Details>
        <Disclosure title="The mathematics" hint="why the shortcut adds a term">
          <div className="prose-text"><Formula>dy/dx = J<sub>F</sub>(x) + I</Formula>
            <p>For <i>y = F(x) + x</i>, the derivative is that of the layers plus the identity. Through many plain blocks, the gradient is a product of the J terms only, and it can shrink or grow. With shortcuts, the expanded product also contains routes that pass through few or no layers. The measured blocks apply one more ReLU after the addition, and blocks that change shape adapt their shortcut.</p></div>
        </Disclosure>
        <Disclosure title="Other measurements and scales" hint="weight gradients, RMS, single convolutions">
          <div className="space-y-4">
            <p className="prose-text">These settings apply to the figure above and the table here.</p>
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              <Seg label="Measure" value={metric} onChange={setMetric} options={GRADIENT_METRICS.map(({ id, label }) => ({ v: id, l: label }))} />
              <Seg label="Positions" value={kind} onChange={setKind} options={[{ v: 'block', l: 'Blocks' }, { v: 'conv', l: 'Convolutions' }]} />
              <Seg label="Scale" value={log ? 1 : 0} onChange={(next) => setLog(Boolean(next))} options={[{ v: 1, l: 'Log' }, { v: 0, l: 'Linear' }]} />
            </div>
            <MeasurementTable find={find} models={models} epoch={epoch} layer={layer} />
            <p className="text-sm text-tx3">L2 is the square root of the summed squares, and RMS is the square root of their mean. For a block, the activation gradient is taken at its output and the weight gradient combines its two convolutions. A log scale leaves out zeros, and hatched blocks are unavailable.</p>
          </div>
        </Disclosure>
        <Disclosure title="All epochs at once" hint="one map per network"><History find={find} models={models} layers={layers} field={field} label={label} log={log} epoch={epoch} selected={selected} choose={(index, at) => { choose(index); setPlaying(false); setEpoch(at) }} /></Disclosure>
      </Details>
    </>}
  </>
}

function MeasurementTable({ find, models, epoch, layer }: { find: Lookup; models: [ModelId, ModelId]; epoch: number; layer: Layer }) {
  const ids = layer.kind === 'block' ? [layer.layer_id, layer.layer_id + '.conv1', layer.layer_id + '.conv2'] : [layer.layer_id]
  return <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Gradient measurements table"><table aria-label="Selected gradient measurements" className="w-full min-w-[640px] text-sm">
    <thead><tr className="text-left text-tx2"><th scope="col" className="py-2 font-normal">Epoch {epoch}</th><th scope="col" className="font-normal">Network</th>{GRADIENT_METRICS.map(({ id, label }) => <th key={id} scope="col" className="px-2 text-right font-normal">{label}</th>)}</tr></thead>
    <tbody>{ids.flatMap((id) => models.map((model) => <tr key={id + model} className="border-t border-line"><th scope="row" className="py-2 text-left font-mono text-[13px] font-normal">{id}</th><td style={{ color: MODELS[model].ink }}>{MODELS[model].name}</td>
      {GRADIENT_METRICS.map(({ id: metric, field }) => <td key={metric} className="px-2 text-right">{text(find(model, epoch, id)?.[field])}</td>)}</tr>))}</tbody>
  </table></div>
}

function History({ find, models, layers, field, label, log, epoch, selected, choose }: {
  find: Lookup; models: [ModelId, ModelId]; layers: Layer[]; field: (typeof GRADIENT_METRICS)[number]['field']; label: string; log: boolean; epoch: number; selected: number; choose: (index: number, epoch: number) => void;
}) {
  const grids = useMemo(() => models.map((model) => layers.map((layer) => find.epochs.map((at) => scaledValue(find(model, at, layer.layer_id)?.[field], log)))), [find, models[0], models[1], layers, field, log])
  const range = useMemo(() => gradientDomain(find, models, layers, field, log), [find, models[0], models[1], layers, field, log])
  return <div>
    <p className="prose-text mb-4">Each row is a position, from the image at the top to the loss at the bottom. Each column is an epoch. Select a cell to show it in the figure above.</p>
    <div className="grid gap-8 md:grid-cols-2">{models.map((model, i) => <div key={model}>
      <p className="mb-2 text-sm font-medium" style={{ color: MODELS[model].ink }}>{MODELS[model].name}</p>
      <Heatmap data={grids[i]} h={layers.length > 30 ? 280 : 220} cmap={magnitude} range={range} className="!w-full" label={MODELS[model].name + ' gradients by epoch and position'}
        selected={[selected, find.epochs.indexOf(epoch)]} onCell={(row, column) => choose(row, find.epochs[column])} />
      <div className="mt-1 flex justify-between text-xs text-tx3"><span>Epoch {find.epochs[0]}</span><span>Epoch {find.epochs.at(-1)}</span></div></div>)}</div>
    <div className="mt-4"><Legend cmap={magnitude} label={label + (log ? ', log scale' : '')} min={compact(log ? 10 ** range[0] : range[0])} max={compact(log ? 10 ** range[1] : range[1])} /></div>
    <p className="mt-2 text-sm text-tx3">Values outside the scale, such as ResNet-56 at epoch 0, take the color at its end.</p>
  </div>
}
