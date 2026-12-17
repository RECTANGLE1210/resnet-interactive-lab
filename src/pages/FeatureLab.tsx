import { useEffect, useState } from 'react'
import { useApp } from '../app/AppProvider'
import { Btn, ModelSelect } from '../components/controls/Controls'
import { cn, Empty, PageHead, Panel, SectionTitle, Tensor } from '../components/layout/Panels'
import { ExploreFurther } from '../components/layout/Learning'
import { ProbBars } from '../components/charts/ProbBars'
import { DataState } from '../components/scientific/DataState'
import { AblationExplorer, GUIDE } from '../features/representation/AblationExplorer'
import { ActivationPanel, GradCamPanel } from '../features/representation/ActivationPanels'
import { ProbeExplorer } from '../features/representation/ProbeExplorer'
import { useResource } from '../hooks/useResource'
import { formatProbability, layerSelection, modelLayers } from '../lib/data/adapters/experiment'
import { dataUrl, repository } from '../lib/data/loader'
import type { Manifest } from '../lib/data/manifest'
import { MODELS, type ModelId } from '../lib/data/modelIds'
import type { DemoImage, FeatureFile, Layer } from '../types/experiments'

const classNames: Record<string, string> = { automobile: 'Car' }
const labelFor = (name: string) => classNames[name] ?? name[0].toUpperCase() + name.slice(1)

export default function FeatureLab() {
  return <>
    <PageHead lab="Experiment 04 · Feature Learning" title="What does a neural network learn to see?"
      sub="Follow an image through the network, then see what changes in its prediction when one channel is disabled." />
    <FeatureExplorer />
  </>
}

export function FeatureExplorer({ startGuided = false }: { startGuided?: boolean }) {
  const [resource, retry] = useResource('representations', () => Promise.all([
    repository.getManifest(), repository.getDemoImages(), repository.getLayerCatalog(),
  ]))
  return <DataState resource={resource} retry={retry}>{([manifest, images, catalog]) =>
    <FeatureWorkspace manifest={manifest} images={images} catalog={catalog} startGuided={startGuided} />
  }</DataState>
}

function FeatureWorkspace({ manifest, images, catalog, startGuided }: {
  manifest: Manifest; images: DemoImage[]; catalog: Layer[]; startGuided: boolean;
}) {
  const { s, set } = useApp()
  const [guided, setGuided] = useState(startGuided || !s.selectedImageId)
  const [filter, setFilter] = useState('')
  const [all, setAll] = useState(false)
  const [revision, advance] = useState(0)
  const model = guided ? GUIDE.model : s.model
  const filtered = images.filter((image) => !filter || image.label === filter)
  const desiredImage = guided ? GUIDE.image : s.selectedImageId
  const image = filtered.find((entry) => entry.image_id === desiredImage) ?? filtered[0]
  const representative = Array.from(new Map(filtered.map((sample) => [sample.label, sample])).values())
  const featured = [...new Set([...(image ? [image] : []), ...representative, ...filtered])].slice(0, 6)
  const chooseImage = (entry: DemoImage) => {
    setGuided(false)
    set({ model, selectedLayerId: guided ? GUIDE.layer : s.selectedLayerId, selectedImageId: entry.image_id })
  }
  const guide = () => {
    set({ model: GUIDE.model, selectedImageId: GUIDE.image, selectedLayerId: GUIDE.layer })
    setGuided(true)
    setFilter('')
    advance((old) => old + 1)
  }
  return <>
    <Panel title="Choose an image" right={<Btn onClick={guide}>Guided dog-to-cat example</Btn>}>
      <div className="mb-3 flex flex-wrap gap-1" role="group" aria-label="Image class">
        {[...new Set(images.map((entry) => entry.label))].map((name) => <button key={name} aria-pressed={filter === name}
          className="min-h-10 rounded-md px-3 text-sm hover:bg-surf2 aria-pressed:bg-resnet-surface aria-pressed:font-semibold"
          onClick={() => setFilter(filter === name ? '' : name)}>{labelFor(name)}</button>)}
        <Btn onClick={() => { setAll(!all); setFilter('') }}>{all ? 'Show fewer images' : 'All images'}</Btn>
      </div>
      {image ? <div className="flex gap-2 overflow-x-auto pb-2">{(all || filter ? filtered : featured).map((entry) =>
        <button key={entry.image_id} aria-label={entry.image_id + ' ' + entry.label} aria-pressed={entry === image} onClick={() => chooseImage(entry)}
          className={cn('min-w-16 shrink-0 rounded-md border p-1 text-xs', entry === image ? 'border-r20 bg-resnet-surface ring-1 ring-r20' : 'border-line')}>
          <img loading="lazy" src={dataUrl(entry.image_path)} alt="" width={52} height={52} className="pixelated mx-auto rounded-sm" />
          {labelFor(entry.label)}
        </button>)}</div> : <Empty text="No recorded demo images in this class." />}
      <div className="mt-3"><ModelSelect value={model} onChange={(value) => {
        setGuided(false); set({ model: value, selectedImageId: image?.image_id, selectedLayerId: guided ? GUIDE.layer : s.selectedLayerId })
      }} /></div>
    </Panel>
    {image && <FeaturePair key={model + '/' + image.image_id + '/' + revision} model={model} image={image}
      catalog={catalog} classes={manifest.classes} guided={guided}
      stopGuide={(layer) => { setGuided(false); set({ model, selectedImageId: image.image_id, selectedLayerId: layer }) }} />}
  </>
}

function FeaturePair({ model, image, catalog, classes, guided, stopGuide }: {
  model: ModelId; image: DemoImage; catalog: Layer[]; classes: string[]; guided: boolean; stopGuide: (layer: string) => void;
}) {
  const [resource, retry] = useResource(model + '/' + image.image_id, () => repository.getFeatures(model, image.image_id))
  return <div className="mt-4"><DataState resource={resource} retry={retry}>{(file) =>
    <FeaturePanels image={image} file={file} catalog={catalog} classes={classes} guided={guided} stopGuide={stopGuide} />
  }</DataState></div>
}

function FeaturePanels({ image, file, catalog, classes, guided, stopGuide }: {
  image: DemoImage; file: FeatureFile; catalog: Layer[]; classes: string[];
  guided: boolean; stopGuide: (layer: string) => void;
}) {
  const { s, set } = useApp()
  const [channelId, selectChannel] = useState<number | null>(guided ? GUIDE.channel : null)
  const [allClasses, showAllClasses] = useState(false)
  const ids = new Set(file.activation_layers.map((layer) => layer.layer_id))
  const layers = modelLayers(catalog, file.model).filter((layer) => ids.has(layer.layer_id))
  const chosen = layerSelection(layers, guided ? GUIDE.layer : s.selectedLayerId)
  const id = chosen?.layer_id
  useEffect(() => { if (!guided && id && s.selectedLayerId !== id) set({ selectedLayerId: id }) }, [guided, id, s.selectedLayerId, set])
  if (!chosen || !id) return <Empty text="This image has no matching recorded layers." />
  const activation = file.activation_layers.find((layer) => layer.layer_id === id)
  const channel = channelId ?? activation?.channels[0]?.channel ?? null
  const choose = (layer: string) => {
    if (layer === id) return
    if (guided) stopGuide(layer)
    else set({ selectedLayerId: layer })
    selectChannel(null)
  }
  const stages = ['stem', 'stage1', 'stage2', 'stage3'] as const
  const activeStage = chosen.stage
  const prediction = file.prediction
  const branch = layers.find((layer) => layer.can_ablate_branch)
  return <>
    <SectionTitle k="network" sub="Follow the input into the network and choose a stage to inspect a recorded layer.">From image to prediction</SectionTitle>
    <div className="grid items-stretch gap-3 lg:grid-cols-[140px_minmax(0,1fr)_240px]">
      <Panel title="Input image"><img src={dataUrl(image.image_path)} alt={'Original CIFAR-10 ' + image.label} width={92} height={92} className="pixelated rounded" />
        <p className="mt-2 text-sm">True label · {labelFor(image.label)}</p></Panel>
      <Panel title={MODELS[file.model].name}>
        <div className="relative grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Network stages">
          {stages.map((stage, index) => {
            const target = layers.find((layer) => layer.stage === stage && layer.kind === 'conv') ?? layers.find((layer) => layer.stage === stage)
            return <button key={stage} type="button" disabled={!target} aria-pressed={stage === activeStage} onClick={() => { if (target) choose(target.layer_id) }}
              className={cn('min-h-12 rounded-md border px-2 py-1 text-sm aria-pressed:ring-2', MODELS[file.model].skip ? 'border-r20 bg-resnet-surface text-r56' : 'border-p20 bg-plain-surface text-p56')}>
              {index ? 'Stage ' + index : 'Stem'}
            </button>
          })}
        </div>
        {MODELS[file.model].skip && <p className="mt-2 text-sm text-r56">Residual shortcuts connect the input and output inside each block.</p>}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">Layer <select aria-label="Activation layer" value={id} onChange={(event) => choose(event.target.value)} className="max-w-full rounded-md border border-line bg-bg p-2 font-mono">{layers.map((item) => <option key={item.layer_id}>{item.layer_id}</option>)}</select></label>
          <Tensor s={chosen.shape} />
        </div>
      </Panel>
      <Panel title="Prediction"><p className="mb-3 text-xl font-semibold capitalize">{prediction.pred_label} · {formatProbability(prediction.probabilities[prediction.pred_id])}</p>
        <ProbBars probs={prediction.probabilities} names={classes} highlight={prediction.pred_id} trueIdx={image.label_id} top={allClasses ? undefined : 3} />
        <Btn className="mt-2" onClick={() => showAllClasses(!allClasses)}>{allClasses ? 'Show top classes' : 'Show all 10 classes'}</Btn></Panel>
    </div>
    <ActivationPanel feature={file} image={image} layerId={id} channelId={channel} choose={selectChannel} />
    <AblationExplorer key={id + '/' + channel} model={file.model} image={image} layer={chosen} classes={classes} channel={channel} setChannel={selectChannel} />
    <ExploreFurther><div className="space-y-3">
      {branch && <Btn onClick={() => choose(branch.layer_id)}>Select residual branch intervention</Btn>}
      <ExploreFurther title="Grad-CAM"><GradCamPanel feature={file} image={image} /></ExploreFurther>
      <ExploreFurther title="Linear probes"><ProbeExplorer initial={file.model} /></ExploreFurther>
      <p className="text-sm text-tx2">A feature map represents internal activations. Grad-CAM shows input regions associated with a class score. A recorded ablation changes one internal channel or branch and keeps the RGB input fixed.</p>
    </div></ExploreFurther>
  </>
}
