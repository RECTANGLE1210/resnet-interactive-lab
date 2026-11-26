import { useEffect, useState } from 'react'
import { useApp } from '../app/AppProvider'
import { Btn, ModelSelect, Seg } from '../components/controls/Controls'
import { cn, Empty, Insight, PageHead, Panel, SectionTitle, Tensor, Toolbar } from '../components/layout/Panels'
import { ArchDiagram } from '../components/network/ArchDiagram'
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

const modes = [
  { v: 'activation', l: 'Feature map' }, { v: 'cam', l: 'Grad-CAM' },
  { v: 'ablation', l: 'Ablation' }, { v: 'probes', l: 'Linear probe' },
] as const
type Mode = (typeof modes)[number]['v']

export default function FeatureLab() {
  return <>
    <PageHead lab="LAB 04 — FEATURE EXPLORER" title="Inside the Neural Network" sub="Inspect learned representations and the recorded effects of individual activation interventions." />
    <FeatureExplorer />
    <SectionTitle k="H">Interpreting the feature experiment</SectionTitle>
    <div className="grid gap-3 md:grid-cols-2">
      <Insight>Activation maps describe an internal tensor. Grad-CAM attributes a class score to image locations. Linear probes estimate the information available to a linear classifier.</Insight>
      <Insight tone="warn">Ablation alters an internal activation. The input RGB image stays fixed, and the downstream heatmap shows the measured change in internal features.</Insight>
    </div>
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
  const [guided, setGuided] = useState(startGuided)
  const [mode, setMode] = useState<Mode>(startGuided ? 'ablation' : 'activation')
  const [filter, setFilter] = useState('')
  const [revision, advance] = useState(0)
  const model = guided ? GUIDE.model : s.model
  const filtered = images.filter((image) => !filter || image.label === filter)
  const desiredImage = guided ? GUIDE.image : s.selectedImageId
  const image = filtered.find((entry) => entry.image_id === desiredImage) ?? filtered[0]
  const chooseImage = (entry: DemoImage) => {
    if (guided) { setGuided(false); set({ model, selectedLayerId: GUIDE.layer, selectedImageId: entry.image_id }) }
    else set({ selectedImageId: entry.image_id })
  }
  const move = (delta: number) => {
    if (!image) return
    const from = filtered.indexOf(image)
    chooseImage(filtered[(from + filtered.length + delta) % filtered.length])
  }
  const guide = () => {
    set({ model: GUIDE.model, selectedImageId: GUIDE.image, selectedLayerId: GUIDE.layer })
    setGuided(true)
    setMode('ablation')
    setFilter('')
    advance((old) => old + 1)
  }


  return <>
    <Toolbar>
      <ModelSelect value={model} onChange={(value) => { setGuided(false); set({ model: value, selectedImageId: image?.image_id, selectedLayerId: guided ? GUIDE.layer : s.selectedLayerId }) }} />
      <Seg label="View" value={mode} onChange={setMode} options={[...modes]} />
      <Btn primary onClick={guide}>Guided dog-to-cat example</Btn>
      <Btn onClick={() => { setGuided(false); setMode('activation'); setFilter(''); set({ selectedLayerId: null, selectedImageId: '' }); advance((old) => old + 1) }}>Reset</Btn>
    </Toolbar>
    {mode === 'probes' ? <ProbeExplorer initial={model} key={model} /> : <>
      <SectionTitle k="A" sub={'Final checkpoint · epoch ' + manifest.training.epochs_per_model[model] + '. Original CIFAR-10 images shown with nearest-neighbor enlargement.'}>Image gallery</SectionTitle>
      <Panel right={<>
        <label className="text-sm text-tx2">Class <select aria-label="Image class" value={filter} className="rounded border border-line bg-bg p-1"
          onChange={(event) => { setFilter(event.target.value); if (guided) { setGuided(false); set({ model, selectedLayerId: GUIDE.layer }) } }}>
          <option value="">All classes</option>{[...new Set(images.map((entry) => entry.label))].map((label) => <option key={label}>{label}</option>)}
        </select></label>
        <Btn disabled={filtered.length < 2} onClick={() => move(-1)}>Previous image</Btn>
        <Btn disabled={filtered.length < 2} onClick={() => move(1)}>Next image</Btn>
      </>}>
        {image ? <>
          <div className="flex flex-wrap gap-2">{filtered.map((entry) => <button key={entry.image_id} title={entry.image_id + ' · ' + entry.label} aria-label={entry.image_id + ' ' + entry.label}
            aria-pressed={entry === image} onClick={() => chooseImage(entry)}
            className={cn('rounded border p-1', entry === image ? 'border-r20 bg-surf2' : 'border-line')}>
            <img loading="lazy" src={dataUrl(entry.image_path)} alt={entry.label} width={39} height={39} className="pixelated rounded" />
          </button>)}</div>
          <p className="mt-2 text-sm text-tx2"><span className="font-mono">{image.image_id}</span> · ground truth {image.label}</p>
        </> : <Empty text="No demo images for this class." />}
      </Panel>
      {image && <FeaturePair key={model + '/' + image.image_id + '/' + revision} mode={mode} model={model} image={image}
        catalog={catalog} classes={manifest.classes} guided={guided} stopGuide={(layer) => { setGuided(false); set({ model, selectedImageId: image.image_id, selectedLayerId: layer }) }} />}
    </>}
  </>
}

function FeaturePair({ model, image, catalog, classes, mode, guided, stopGuide }: {
  model: ModelId; image: DemoImage; catalog: Layer[]; classes: string[]; mode: Mode;
  guided: boolean; stopGuide: (layer: string) => void;
}) {
  const [resource, retry] = useResource(model + '/' + image.image_id, () => repository.getFeatures(model, image.image_id))
  return <div className="mt-4"><DataState resource={resource} retry={retry}>{(file) =>
    <FeaturePanels mode={mode} image={image} file={file} catalog={catalog} classes={classes} guided={guided} stopGuide={stopGuide} />
  }</DataState></div>
}

function FeaturePanels({ mode, image, file, catalog, classes, guided, stopGuide }: {
  mode: Mode; image: DemoImage; file: FeatureFile; catalog: Layer[]; classes: string[];
  guided: boolean; stopGuide: (layer: string) => void;
}) {
  const { s, set } = useApp()
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [channelId, selectChannel] = useState<number | null>(guided ? GUIDE.channel : null)
  const [offLayer, setOffLayer] = useState<string | null>(null)
  useEffect(() => { if (mode !== 'ablation') setOffLayer(null) }, [mode])
  const ids = new Set(file.activation_layers.map((layer) => layer.layer_id))
  const layers = modelLayers(catalog, file.model).filter((layer) => ids.has(layer.layer_id))
  const chosen = layerSelection(layers, guided ? GUIDE.layer : s.selectedLayerId)
  const id = chosen?.layer_id
  const blocks = layers.filter((layer) => layer.kind === 'block')
  useEffect(() => { if (!guided && id && s.selectedLayerId !== id) set({ selectedLayerId: id }) }, [guided, id, s.selectedLayerId, set])
  if (!chosen || !id) return <Empty text="This image has no matching recorded layers." />
  const index = layers.findIndex((layer) => layer.layer_id === id)
  const activeBlock = blocks.findIndex((layer) => layer.layer_id === id ||
    (chosen.kind === 'conv' && id.startsWith(layer.layer_id + '.')))
  const choose = (layer: string) => {
    if (guided && layer === id) return
    if (guided) stopGuide(layer)
    else set({ selectedLayerId: layer })
    selectChannel(null)
    setOffLayer(null)
  }
  const blockToggle = mode === 'ablation' && MODELS[file.model].skip ? <Btn onClick={() => {
    const next = chosen.kind === 'block' ? layers.find((layer) => layer.can_ablate_channel) : blocks.find((layer) => layer.can_ablate_branch)
    if (next) choose(next.layer_id)
  }}>{chosen.kind === 'block' ? 'Select channel intervention' : 'Select residual branch intervention'}</Btn> : null
  return <>
    <SectionTitle k="B" sub="Choose a recorded layer. The diagram highlights the containing block for convolution layers.">Network representation</SectionTitle>
    <Panel title={MODELS[file.model].name} right={<span className="text-sm text-tx2">Prediction {file.prediction.pred_label} · {formatProbability(file.prediction.probabilities[file.prediction.pred_id])}</span>}>
      <div className="overflow-x-auto"><div className="min-w-[580px]"><ArchDiagram skip={MODELS[file.model].skip} n={(MODELS[file.model].depth - 2) / 6}
        selected={activeBlock + 1} onSelect={(value) => { const block = blocks[value - 1]; if (block) choose(block.layer_id) }}
        catalog={blocks} branchOff={mode === 'ablation' && offLayer === id} /></div></div>
      <div className="mb-2 flex flex-wrap items-center gap-1">{['stem', 'stage1', 'stage2', 'stage3'].map((stage) => <button key={stage} aria-expanded={!collapsed.includes(stage)}
        onClick={() => setCollapsed((old) => old.includes(stage) ? old.filter((name) => name !== stage) : [...old, stage])}
        className="rounded border border-line px-2 py-1 text-xs">{stage === 'stem' ? 'Stem' : 'Stage ' + stage.at(-1)}</button>)}</div>
      <div className="flex flex-wrap items-center gap-2">
        <Btn disabled={index === 0} onClick={() => choose(layers[index - 1].layer_id)}>Previous layer</Btn>
        <select aria-label="Activation layer" value={id} onChange={(event) => choose(event.target.value)} className="rounded border border-line bg-bg p-2 font-mono text-sm text-skip">{layers.filter((item) => item.layer_id === id || !collapsed.includes(item.stage)).map((item) => <option key={item.layer_id}>{item.layer_id}</option>)}</select>
        <Btn disabled={index === layers.length - 1} onClick={() => choose(layers[index + 1].layer_id)}>Next layer</Btn>
        <Tensor s={chosen.shape} /><span className="text-sm text-tx2">{chosen.channels} channels</span>{blockToggle}
      </div>
    </Panel>
    {mode === 'activation' && <ActivationPanel feature={file} image={image} layerId={id} channelId={channelId} choose={selectChannel} />}
    {mode === 'cam' && <GradCamPanel feature={file} image={image} />}
    {mode === 'ablation' && <AblationExplorer key={id} model={file.model} image={image} layer={chosen} classes={classes} channel={channelId}
      setChannel={selectChannel} branchActive={(active) => setOffLayer(active ? id : null)} />}
  </>
}
