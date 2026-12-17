import { Disclosure, Formula, Insight, PageHead, Panel, SectionTitle, Tensor } from '../components/layout/Panels'
import { DataState } from '../components/scientific/DataState'
import { Refs } from '../components/scientific/References'
import { useResource } from '../hooks/useResource'
import { repository } from '../lib/data/loader'
import { MODELS } from '../lib/data/modelIds'

export default function Methodology() {
  const [resource, retry] = useResource('methodology', () => Promise.all([
    repository.getManifest(), repository.getQualityReport(), repository.getModelSummaries(),
  ]))
  return <div className="mx-auto max-w-4xl">
    <PageHead title="About ResNet Lab" sub="Four recorded training runs explore how residual connections affect optimization and image prediction. The lab reads precomputed measurements from the CIFAR-10 experiments." />
    <a className="text-sm font-semibold text-r56 underline" href="https://github.com/RECTANGLE1210/resnet-interactive-lab">GitHub repository</a>
    <SectionTitle k="1">Research questions</SectionTitle>
    <ul className="list-disc space-y-1 pl-5 text-tx2"><li>Does greater depth cause optimization degradation in plain CNNs?</li><li>How do skip connections affect gradient behavior?</li><li>How does architecture affect local loss geometry?</li><li>How do internal channel interventions influence predictions?</li></ul>
    <DataState resource={resource} retry={retry}>{([manifest, quality, summaries]) => {
      const rows = [
        ['Run', manifest.run_id],
        ['Dataset', 'CIFAR-10 · ' + manifest.input_shape.join(' × ') + ' (C × H × W)'],
        ['Split', [manifest.train_count, manifest.validation_count, manifest.test_count].map((count) => count.toLocaleString()).join(' / ') + ' train / validation / test'],
        ['Recorded runs', manifest.models.length + ' · one per model · seed ' + manifest.seed],
        ['Epochs per model', summaries.map((model) => MODELS[model.model].name + ' ' + model.epochs).join(' · ')],
        ['Optimizer', manifest.training.optimizer + ', momentum ' + manifest.training.momentum + ', weight decay ' + manifest.training.weight_decay],
        ['Batch size', manifest.training.batch_size], ['Learning rate', manifest.training.lr_schedule],
      ]
      return <>
        <SectionTitle k="2">Experimental setup</SectionTitle>
        <Panel><dl className="space-y-2 text-sm">{rows.map(([label, value]) => <div key={label} className="grid grid-cols-[minmax(5rem,1fr)_3fr] gap-3 border-b border-line pb-2"><dt className="text-tx3">{label}</dt><dd className="break-words font-mono">{value}</dd></div>)}</dl>
          <div className="mt-3 text-xs text-tx3">{quality.history_rows.toLocaleString()} history · {quality.gradient_rows.toLocaleString()} gradients · {quality.feature_image_model_pairs} feature pairs · {quality.ablation_image_model_pairs} ablation pairs · {quality.linear_probes} probes</div></Panel>
        <SectionTitle k="3">Architecture</SectionTitle>
        <Formula caption="CIFAR ResNet depth">D = 6n + 2</Formula>
        <div className="mt-3 grid gap-3 md:grid-cols-2">{summaries.map(({ model, depth, parameters, final_test }) => <Panel key={model} title={<span style={{ color: MODELS[model].color }}>{MODELS[model].name}</span>}><span className="font-mono text-xs text-tx2">n = {(depth - 2) / 6} · {parameters.toLocaleString()} params · {final_test.accuracy.toFixed(2)}% final test accuracy</span><div className="mt-1 flex flex-wrap gap-1"><Tensor s={[16, 32, 32]} /><Tensor s={[32, 16, 16]} /><Tensor s={[64, 8, 8]} /></div></Panel>)}</div>
        <div className="mt-3 grid gap-3 md:grid-cols-2"><Panel title="Plain block">Conv → BN → ReLU → Conv → BN → ReLU</Panel><Panel title="Residual block">Conv → BN → ReLU → Conv → BN → <span className="text-skip">+ S(x)</span> → ReLU</Panel></div>
        <SectionTitle k="4">Measurement protocols</SectionTitle>
        <div className="space-y-2">
          <Disclosure title="Gradient measurement">L2 = √Σg² and RMS = √mean(g²) across the tensor entries. Weight and activation gradients were measured on a fixed batch of 32 training images in evaluation mode at initialization and after each epoch.</Disclosure>
          <Disclosure title="Loss landscape">Random direction filters are scaled to match checkpoint filter norms. BatchNorm is frozen. Each grid point evaluates {manifest.landscape.samples_per_point.toLocaleString()} fixed training images around the final checkpoint.</Disclosure>
          <Disclosure title="Feature analysis">The exporter selects activation channels by spatial standard deviation. Encoded pixels reconstruct approximate activation values from a recorded minimum and maximum. Grad-CAM targets the true-class logit at the final block. Each intervention zeros one recorded channel or residual branch. Linear probes estimate separability using 5,000 training and 2,000 validation images.</Disclosure>
        </div>
      </>
    }}</DataState>
    <SectionTitle k="5">Limitations</SectionTitle>
    <Insight tone="warn"><ul className="list-disc space-y-1 pl-5"><li>Single seed on CIFAR-10 using a training schedule adapted from the original paper.</li><li>Fixed-batch gradient snapshots and local two-dimensional loss slices.</li><li>Recorded demo images and one precomputed intervention at a time.</li><li>Offline training and inference. Feature maps show internal representations.</li></ul></Insight>
    <SectionTitle k="6">References</SectionTitle><div className="grid gap-3 md:grid-cols-2"><Refs /><a href="https://poloclub.github.io/cnn-explainer/" className="rounded-lg border border-line bg-surf p-4 hover:border-r20">CNN Explainer</a></div>
  </div>
}
