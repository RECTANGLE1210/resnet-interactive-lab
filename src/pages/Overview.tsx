import { useApp } from '../app/AppProvider'
import { Btn } from '../components/controls/Controls'
import { ArchDiagram } from '../components/network/ArchDiagram'
import { Formula, Insight, Panel, SectionTitle } from '../components/layout/Panels'
import { LineChart } from '../components/charts/LineChart'
import { DataState } from '../components/scientific/DataState'
import { Refs } from '../components/scientific/References'
import { useResource } from '../hooks/useResource'
import { repository, dataUrl } from '../lib/data/loader'
import { isCompletedRun } from '../lib/data/manifest'
import { MODELS } from '../lib/data/modelIds'
import { trainingSeries } from '../features/degradation/training'

const labs = [
  ['lab1', 'Depth & Degradation', 'Training curves and architecture comparison.'],
  ['lab2', 'Gradient Flow Explorer', 'Layer-wise gradients over training.'],
  ['lab3', 'Loss Landscape', 'Filter-normalized 2D loss slices.'],
  ['lab4', 'Feature Explorer', 'Feature maps, Grad-CAM, ablation, and probes.'],
] as const

export default function Overview() {
  const { go } = useApp()
  const [resource, retry] = useResource('overview', () => Promise.all([
    repository.getManifest(), repository.getQualityReport(), repository.getModelSummaries(),
    repository.getTrainingHistory(), repository.getDemoImages(),
  ]))
  return <>
    <div className="grid items-center gap-8 py-6 lg:grid-cols-[1.1fr_1fr]">
      <div>
        <div className="mb-3 font-mono text-xs tracking-wider text-skip">RESNET INTERACTIVE LAB</div>
        <h1 className="text-5xl font-bold leading-[1.1] tracking-tight max-sm:text-4xl">Why Do Deeper Networks Need Skip Connections?</h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-tx2">Explore the optimization of deep convolutional networks through four experiments comparing plain CNNs and residual networks trained on CIFAR-10.</p>
        <div className="mt-6 flex flex-wrap gap-3"><Btn primary onClick={() => go('lab1')}>Start Exploring</Btn><Btn onClick={() => go('method')}>View Methodology</Btn></div>
      </div>
      <Panel note="Illustrations of the CIFAR network architecture.">
        <div className="text-xs text-p56">Plain CNN · sequential flow</div><ArchDiagram skip={false} n={3} compact />
        <div className="mt-2 text-xs text-r20">Residual network · shortcut paths</div><ArchDiagram skip n={3} compact />
      </Panel>
    </div>
    <DataState resource={resource} retry={retry}>{([manifest, quality, summaries, history, images]) => {
      const best = Math.max(...summaries.map((model) => model.final_test.accuracy))
      const stats = [[manifest.models.length, 'Neural architectures'], [manifest.training.epochs_target, 'Epochs per model'],
        [quality.gradient_rows.toLocaleString(), 'Gradient measurements'], [best.toFixed(2) + '%', 'Best test accuracy']]
      const previews = [
        <LineChart height={106} series={trainingSeries(history, ['Plain56', 'ResNet56'], 'train_curve_error')} summary="Measured fixed-training-subset error" yFmt={(v) => v.toFixed(0)} />,
        <div><span className="text-xs text-tx3">Architecture illustration</span><ArchDiagram skip n={3} compact animate={false} /></div>,
        <div className="grid min-h-25 place-items-center"><Formula caption="Loss measured around a checkpoint">L(θ* + αd + βe)</Formula></div>,
        <div className="flex flex-wrap items-center justify-center gap-3">{images.slice(0, 3).map((image) => <img key={image.image_id} src={dataUrl(image.image_path)} alt={image.label} width={64} height={64} className="pixelated h-16 w-16 rounded" />)}</div>,
      ]
      return <>
        <div className="grid grid-cols-2 gap-4 border-y border-line py-5 md:grid-cols-4">{stats.map(([value, label]) => <div key={label}><div className="font-mono text-3xl">{value}</div><div className="text-xs text-tx3">{label}</div></div>)}</div>
        <SectionTitle k="INSIGHT" sub={isCompletedRun(manifest, quality) ? 'The export quality report confirms the planned checkpoints.' : 'The quality report indicates an incomplete run.'}>Same size, very different outcome</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">{summaries.filter(({ depth }) => depth === 56).map((row) => (
          <Panel key={row.model} className="border-t-4" title={<span style={{ color: MODELS[row.model].color }}>{MODELS[row.model].name}</span>}>
            <div className="flex flex-wrap gap-x-10 gap-y-2"><div><div className="text-xs text-tx3">Training error</div><div className="font-mono text-3xl">{row.final_train.error.toFixed(4)}%</div></div><div><div className="text-xs text-tx3">Test accuracy</div><div className="font-mono text-3xl">{row.final_test.accuracy.toFixed(2)}%</div></div></div>
            <div className="mt-2 font-mono text-xs text-tx3">{row.parameters.toLocaleString()} trainable parameters · {row.skip ? 'with' : 'without'} skip connections</div>
          </Panel>
        ))}</div>
        <div className="mt-3"><Insight><b className="text-tx">The degradation problem.</b> In this run, increasing depth for the plain network made it harder to fit the training set. Residual shortcuts reduced final training error at the same depth.</Insight></div>
        <SectionTitle k="EXPERIMENTS">Four interactive experiments</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">{labs.map(([id, title, text], i) => <button key={id} onClick={() => go(id)} className="min-w-0 rounded-lg border border-line bg-surf p-4 text-left hover:border-r20">
          <div className="mb-3 min-h-28 rounded-md bg-bg p-3">{previews[i]}</div><div className="text-lg font-semibold">{title}</div><div className="text-sm text-tx2">{text}</div><div className="mt-2 text-sm text-r20">Open lab</div>
        </button>)}</div>
      </>
    }}</DataState>
    <SectionTitle k="FOUNDATIONS">Research foundations</SectionTitle>
    <div className="grid gap-3 md:grid-cols-2"><Refs /></div>
  </>
}
