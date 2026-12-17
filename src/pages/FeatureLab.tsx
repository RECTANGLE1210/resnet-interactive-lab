import { useState } from 'react'
import { ProbBars } from '../components/charts/ProbBars'
import { Btn, ModelSelect, Seg, Switch } from '../components/controls/Controls'
import { cn, Details, Disclosure, Empty, Opening, shapeText } from '../components/layout/Panels'
import { DataState } from '../components/scientific/DataState'
import { EncodedHeatmap } from '../features/representation/EncodedHeatmap'
import { GradCam } from '../features/representation/GradCam'
import { NetworkFlow, OffTile } from '../features/representation/NetworkFlow'
import { ProbeExplorer } from '../features/representation/ProbeExplorer'
import { decisiveLayers, EXAMPLE, layerForStage, readLayer, STAGES, STAGE_TITLES, type Stage } from '../features/representation/selection'
import { useResource } from '../hooks/useResource'
import { modelLayers, selectionKey } from '../lib/data/adapters/experiment'
import { interventionSupport } from '../lib/data/capabilities'
import { dataUrl, repository } from '../lib/data/loader'
import type { Manifest } from '../lib/data/manifest'
import { MODELS, type ModelId } from '../lib/data/modelIds'
import { compact, probability } from '../lib/format'
import type { AblationFile, DemoImage, FeatureFile, Layer } from '../types/experiments'

interface Selection { model: ModelId; image: string; stage: Stage; layers: Partial<Record<Stage, string>>; channel: number | null }
const OPENING: Selection = { model: EXAMPLE.model, image: EXAMPLE.image, stage: 'stem', layers: {}, channel: EXAMPLE.channel }

export default function FeatureLab() {
  return <>
    <Opening number={4} title="From pixels to predictions">
      <p>Each small tile shows how one channel of a trained network responds to the image. Pick a tile, switch that channel off, and watch the prediction.</p>
    </Opening>
    <FeatureExplorer />
  </>
}

export function FeatureExplorer({ compactView = false }: { compactView?: boolean }) {
  const [resource, retry] = useResource('representations', () => Promise.all([repository.getManifest(), repository.getDemoImages(), repository.getLayerCatalog()]))
  return <DataState resource={resource} retry={retry} height={640}>{([manifest, images, catalog]) => <FeatureWorkspace manifest={manifest} images={images} catalog={catalog} compactView={compactView} />}</DataState>
}

function FeatureWorkspace({ manifest, images, catalog, compactView }: { manifest: Manifest; images: DemoImage[]; catalog: Layer[]; compactView: boolean }) {
  const [selection, setSelection] = useState<Selection>(OPENING)
  const [every, setEvery] = useState(false)
  const image = images.find((entry) => entry.image_id === selection.image) ?? images[0]
  const onePerClass = manifest.classes.flatMap((label) => {
    const own = images.filter((entry) => entry.label === label)
    return own.length ? [own.find((entry) => entry === image) ?? own.find((entry) => entry.image_id === EXAMPLE.image) ?? own[0]] : []
  })
  const [resource, retry] = useResource(selection.model + '/' + image.image_id, () => Promise.all([repository.getFeatures(selection.model, image.image_id), repository.getAblations(selection.model, image.image_id)]))
  const update = (patch: Partial<Selection>) => setSelection((old) => ({ ...old, ...patch }))
  const changed = selection.model !== OPENING.model || selection.image !== OPENING.image || selection.stage !== OPENING.stage || selection.channel !== OPENING.channel
  return <>
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div role="group" aria-label="Choose an image" className="flex flex-wrap items-end gap-1.5">
        {(every ? images : onePerClass).map((entry) => <button key={entry.image_id} type="button" aria-label={entry.image_id + ' ' + entry.label} aria-pressed={entry === image} title={entry.label} onClick={() => update({ image: entry.image_id })}
          className="p-[3px] shadow-[0_0_0_1px_transparent] hover:shadow-[0_0_0_2px_var(--color-edge)] aria-pressed:shadow-[0_0_0_2.5px_var(--color-tx)]">
          <img loading="lazy" src={dataUrl(entry.image_path)} alt="" width={42} height={42} className="pixelated" /></button>)}
        <Btn className="ml-1" onClick={() => setEvery(!every)}>{every ? 'One per class' : 'All ' + images.length}</Btn>
      </div>
      <div className="flex flex-wrap items-center gap-3"><ModelSelect value={selection.model} onChange={(model) => update({ model })} />
        {changed && <Btn onClick={() => setSelection(OPENING)}>Back to the first example</Btn>}</div>
    </div>
    <DataState resource={resource} retry={retry} height={680}>{([feature, ablation]) =>
      <Workspace key={selection.model + '/' + image.image_id} image={image} feature={feature} ablation={ablation} catalog={catalog} classes={manifest.classes} selection={selection} update={update} compactView={compactView} />}</DataState>
  </>
}

function Workspace({ image, feature, ablation, catalog, classes, selection, update, compactView }: {
  image: DemoImage; feature: FeatureFile; ablation: AblationFile; catalog: Layer[]; classes: string[]; selection: Selection; update: (patch: Partial<Selection>) => void; compactView: boolean;
}) {
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const move = (patch: Partial<Selection>) => { setActiveKey(null); update(patch) }
  const layers = modelLayers(catalog, feature.model)
  const activationOf = (stage: Stage) => {
    const layer = layerForStage(layers, stage, selection.layers[stage])
    return feature.activation_layers.find((entry) => entry.layer_id === layer?.layer_id)
  }
  const found = STAGES.map((stage) => [stage, activationOf(stage)] as const)
  if (found.some(([, activation]) => !activation?.channels.length)) return <Empty text="Feature maps are missing for part of this network." />
  const activations = Object.fromEntries(found) as Record<Stage, FeatureFile['activation_layers'][number]>
  const { stage } = selection
  const activation = activations[stage]
  const layer = layers.find((entry) => entry.layer_id === activation.layer_id)!
  const isBlock = layer.kind === 'block'
  const recorded = activation.channels.find((entry) => entry.channel === selection.channel)
  const shown = recorded ?? activation.channels[0]
  const substituted = selection.channel !== null && !recorded
  const support = interventionSupport(ablation.ablations, layer, shown.channel)
  // The key covers model, image, layer and channel, so any change of selection restores the original prediction.
  const key = selectionKey(feature.model, image.image_id, layer.layer_id, isBlock ? null : shown.channel)
  const off = activeKey === key && support.supported
  const result = off ? support.record : undefined
  const { baseline } = ablation
  const probabilities = result?.prob_after ?? baseline.probabilities
  const predictedId = result?.pred_after_id ?? baseline.pred_id
  const predicted = classes[predictedId]
  const decisive = decisiveLayers(ablation.ablations)
  const { block, part } = readLayer(layer.layer_id)
  const stageLayers = layers.filter((entry) => entry.stage === stage)
  const blocks = [...new Set(stageLayers.map((entry) => readLayer(entry.layer_id).block))].filter((value): value is number => value !== null)
  const openLayer = (id: string) => move({ layers: { ...selection.layers, [stage]: id }, channel: null })
  const layerAt = (nextBlock: number, nextPart: string) => 'layer' + stage.at(-1) + '.' + (nextBlock - 1) + (nextPart === 'output' ? '' : '.' + nextPart)
  const target = isBlock ? 'the layers of this block' : 'channel ' + shown.channel
  const truth = classes[image.label_id]
  const reference = baseline.pred_label
  const anyDecisive = !isBlock && activation.channels.some((entry) => { const own = interventionSupport(ablation.ablations, layer, entry.channel); return own.supported && own.record.prediction_changed })
  return <>
    <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_17.5rem]">
      <div className="min-w-0">
        <NetworkFlow image={image} activations={activations} stage={stage} channel={shown.channel} off={off && !isBlock} choose={(next, channel) => move({ stage: next, channel })} />
        <div className="rounded-md border border-edge px-4 py-5 sm:px-6" data-testid="channel-detail">
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <div>
              {off && !isBlock ? <div className="aspect-square w-48 border border-neg" role="img" aria-label={'Channel ' + shown.channel + ' set to zero everywhere'}><OffTile /></div>
                : <EncodedHeatmap map={shown.map} label={'Channel ' + shown.channel + ' activation'} size={192} signed legend="Response, this map’s own scale" inspect />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3"><h2 className="text-2xl">Channel {shown.channel}</h2>
                <p className="text-sm text-tx3"><code className="font-mono">{layer.layer_id}</code>, {shapeText(layer.shape)}</p></div>
              {substituted && <p role="status" className="mt-1 text-sm text-tx2">Channel {selection.channel} is not among the eight recorded here, so channel {shown.channel} is shown.</p>}
              <div className={cn('mt-3 rounded-md px-4 py-3 transition-colors duration-200', off ? 'bg-[#fbecea]' : 'bg-surf2')}>
                <Switch checked={!off} disabled={!support.supported} onChange={(on) => setActiveKey(on ? null : key)} label={isBlock ? 'Residual branch enabled' : 'Channel enabled'}>
                  <span className="text-base">{isBlock ? 'Layers of this block' : 'Channel ' + shown.channel} {off ? 'switched off' : 'on'}</span></Switch>
                <p className="mt-1.5 min-h-[3rem] text-[15px] leading-relaxed text-tx2" aria-live="polite" data-testid="verdict">
                  {!support.supported ? support.reason : result
                    ? (result.prediction_changed
                      ? <>The answer changes from <strong className="font-semibold text-tx">{reference}</strong> to <strong className="font-semibold text-neg">{predicted}</strong>. The probability of {reference} goes from {probability(baseline.probabilities[baseline.pred_id])} to {probability(probabilities[baseline.pred_id])}.</>
                      : <>The answer is still <strong className="font-semibold text-tx">{reference}</strong>. Its probability goes from {probability(baseline.probabilities[baseline.pred_id])} to {probability(probabilities[baseline.pred_id])}.</>)
                    : isBlock ? 'Switch off the layers of this block and keep only its shortcut.' : 'Switch it off to see what the network predicts without it.'}</p>
              </div>
              {blocks.length > 0 && <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex flex-wrap items-center gap-2.5"><span className="text-sm text-tx2">Block</span>
                  <div role="group" aria-label={'Block in ' + STAGE_TITLES[stage]} className="flex flex-wrap gap-1">{blocks.map((number) => {
                    const marks = ['conv1', 'conv2', 'output'].some((name) => decisive.has(layerAt(number, name)))
                    return <button key={number} type="button" aria-pressed={number === block} aria-label={'Block ' + number + (marks ? ', contains a channel or branch that changes the answer' : '')} onClick={() => openLayer(layerAt(number, part))}
                      className="relative h-8 w-8 rounded-[3px] bg-surf2 text-sm hover:bg-line aria-pressed:bg-tx aria-pressed:text-white">{number}{marks && <Dot />}</button>
                  })}</div></div>
                <Seg label="Show" value={part} onChange={(next) => openLayer(layerAt(block!, next))} options={[{ v: 'conv1', l: '1st conv' }, { v: 'conv2', l: '2nd conv' }, { v: 'output', l: 'Block output' }]} />
              </div>}
            </div>
          </div>
          <div className="mt-5 border-t border-line pt-4">
            <div role="group" aria-label="Recorded channels" className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">{activation.channels.map((entry) => {
              const own = interventionSupport(ablation.ablations, layer, entry.channel)
              const marks = !isBlock && own.supported && own.record.prediction_changed
              return <button key={entry.channel} type="button" aria-pressed={entry === shown} aria-label={'Channel ' + entry.channel + (marks ? ', changes the answer when switched off' : '')} onClick={() => move({ channel: entry.channel })} className="group relative text-left">
                <span className="block aspect-square shadow-[0_0_0_1px_var(--color-edge)] group-hover:shadow-[0_0_0_2px_var(--color-tx3)] group-aria-pressed:shadow-[0_0_0_3px_var(--color-tx)]">{off && !isBlock && entry === shown ? <OffTile /> : <EncodedHeatmap map={entry.map} label="" signed fill />}</span>
                <span className="mt-1.5 block text-[13px] text-tx2 group-aria-pressed:font-medium group-aria-pressed:text-tx">{entry.channel}{marks && <Dot inline />}</span></button>
            })}</div>
            <p className="mt-3 text-sm leading-relaxed text-tx3">The {activation.channels.length} recorded channels out of {layer.channels}, chosen for varying most across this image. {activation.channels[0].map.min < 0 || activation.channels.some((entry) => entry.map.min < 0) ? 'Green is a positive response and purple a negative one.' : 'Darker green is a stronger response.'} {anyDecisive && <><span className="whitespace-nowrap"><Dot inline /> changes the answer</span> when switched off.</>}</p>
            {off && <p className="mt-1 text-sm leading-relaxed text-tx2">{isBlock ? 'The maps show the network before the switch. The shortcut still carries a signal through this block.' : 'The other maps show the network before the switch. Their changed versions were not recorded.'}</p>}
          </div>
        </div>
      </div>
      <section aria-label="Prediction" className="lg:sticky lg:top-4">
        <p className="text-sm text-tx2">{MODELS[feature.model].name} predicts</p>
        <p data-testid="current-prediction" className={cn('font-serif text-[2.75rem] leading-[1.1] transition-colors duration-200', result?.prediction_changed && 'text-neg')}>{predicted} <span className="font-sans text-xl font-medium">{probability(probabilities[predictedId])}</span></p>
        <p className="mb-4 mt-1 min-h-12 text-sm leading-relaxed text-tx2" data-testid="prediction-note">{result ? <>Originally {reference}, {probability(baseline.probabilities[baseline.pred_id])}, with {target} on. </> : null}
          The image is labeled {truth}{predictedId === image.label_id ? ', so this is correct.' : ', so this is wrong.'}</p>
        <ProbBars probs={probabilities} before={result ? baseline.probabilities : undefined} names={classes} predicted={predictedId} truth={image.label_id} />
        <p className="mt-3 text-sm text-tx3">{result ? 'Dashed outlines mark the original probabilities.' : 'Probabilities for all ten classes.'}</p>
      </section>
    </div>

    {!compactView && <>
      <div className="prose-text mt-16 space-y-3">
        <h2 className="text-[1.625rem] text-tx">One channel is not one concept</h2>
        <p>It is tempting to call channel 3 in the first layer a “dog detector”. Keep it selected and choose a truck, a ship or a frog: in ResNet-56, switching it off changes those answers too. It sits in the very first layer, so everything after it depends on it.</p>
        <p>Most single channels matter far less. Try a few in the deeper stages. Every result here was recorded in advance for this exact image, network and channel, with the image itself left unchanged. Only one thing can be switched off at a time because combinations were not recorded.</p>
      </div>
      <Details>
        <Disclosure title="Where in the image? Grad-CAM" hint="regions associated with the true class"><GradCam feature={feature} image={image} /></Disclosure>
        <Disclosure title="When do classes become separable? Linear probes" hint="accuracy at each position"><ProbeExplorer initial={MODELS[feature.model].depth} /></Disclosure>
        {MODELS[feature.model].skip && <Disclosure title="Switching off a whole residual branch" hint="keep only the shortcut">
          <div className="prose-text space-y-3"><p>In a residual block, the layers F(x) can be set to zero while the shortcut still carries the input forward. Open a stage above, choose <strong>Block output</strong>, and use the same switch. A plain block has no such route.</p>
            <Btn onClick={() => { move({ stage: 'stage1', layers: { ...selection.layers, stage1: 'layer1.0' }, channel: null }); document.getElementById('content')?.scrollIntoView() }}>Show block 1 of stage 1</Btn></div></Disclosure>}
        <Disclosure title="What changed inside the network" hint="downstream effect of the current switch">
          {result ? <div className="flex flex-wrap gap-8"><EncodedHeatmap map={result.downstream_mean_abs_change_map} label="Downstream mean absolute activation change" size={180} legend="Mean absolute change" />
            <dl className="space-y-3 text-sm"><div><dt className="text-tx3">Probability of {truth}</dt><dd className="text-lg">{probability(result.true_class_prob_before)} → {probability(result.true_class_prob_after)}</dd></div>
              <div><dt className="text-tx3">RMS change in downstream features</dt><dd className="text-lg">{compact(result.downstream_feature_delta_rms)}</dd></div><div><dt className="text-tx3">Mean absolute change</dt><dd className="text-lg">{compact(result.downstream_change_mean_abs)}</dd></div></dl></div>
            : <p className="prose-text">Switch something off above to see its recorded effect on later features.</p>}
        </Disclosure>
      </Details>
    </>}
  </>
}

function Dot({ inline }: { inline?: boolean }) {
  return <span aria-hidden="true" className={cn('h-[7px] w-[7px] rounded-full bg-neg', inline ? 'ml-1 inline-block align-middle' : 'absolute right-[3px] top-[3px]')} />
}
