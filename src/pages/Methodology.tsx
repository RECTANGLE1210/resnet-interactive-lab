import type { ReactNode } from 'react'
import { Opening, shapeText } from '../components/layout/Panels'
import { DataState } from '../components/scientific/DataState'
import { useResource } from '../hooks/useResource'
import { repository } from '../lib/data/loader'
import { MODELS } from '../lib/data/modelIds'

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section className="grid gap-x-12 gap-y-3 border-t border-line py-9 md:grid-cols-[15rem_minmax(0,1fr)]">
    <h2 className="text-[1.5rem] leading-tight">{title}</h2>
    <div className="prose-text min-w-0 space-y-4">{children}</div>
  </section>
}

const Method = ({ term, children }: { term: string; children: ReactNode }) => <div><h3 className="font-sans text-base font-semibold text-tx">{term}</h3><p className="mt-0.5">{children}</p></div>

const papers = [
  ['Deep Residual Learning for Image Recognition', 'Kaiming He, Xiangyu Zhang, Shaoqing Ren and Jian Sun, CVPR 2016', 'https://arxiv.org/abs/1512.03385'],
  ['Visualizing the Loss Landscape of Neural Nets', 'Hao Li, Zheng Xu, Gavin Taylor, Christoph Studer and Tom Goldstein, NeurIPS 2018', 'https://arxiv.org/abs/1712.09913'],
  ['Grad-CAM: Visual Explanations from Deep Networks via Gradient-based Localization', 'Ramprasaath R. Selvaraju et al., ICCV 2017', 'https://arxiv.org/abs/1610.02391'],
  ['Understanding Intermediate Layers Using Linear Classifier Probes', 'Guillaume Alain and Yoshua Bengio, 2016', 'https://arxiv.org/abs/1610.01644'],
]

export default function Methodology() {
  const [resource, retry] = useResource('methodology', () => Promise.all([repository.getManifest(), repository.getQualityReport(), repository.getModelSummaries()]))
  return <>
    <Opening title="How this was measured">
      <p>This site explains residual networks with recorded results from four small image classifiers. Training and measurement happened beforehand. Your browser only draws the stored results.</p>
      <p><a href="https://github.com/RECTANGLE1210/resnet-interactive-lab">Source code and data on GitHub</a></p>
    </Opening>
    <DataState resource={resource} retry={retry} height={900}>{([manifest, quality, summaries]) => {
      const number = (value: number) => value.toLocaleString('en-US')
      const rows: [string, ReactNode][] = [
        ['Dataset', 'CIFAR-10, color images of ' + manifest.input_shape[1] + ' × ' + manifest.input_shape[2] + ' pixels in ten classes'],
        ['Images', `${number(manifest.train_count)} for training, ${number(manifest.validation_count)} for validation, ${number(manifest.test_count)} for testing`],
        ['Runs', `One per network, all with seed ${manifest.seed}`],
        ['Length', manifest.training.epochs_target + ' epochs, batches of ' + manifest.training.batch_size],
        ['Optimizer', `${manifest.training.optimizer}, momentum ${manifest.training.momentum}, weight decay ${manifest.training.weight_decay}`],
        ['Learning rate', '0.1, divided by 10 after half and after three quarters of training'],
        ['Run ID', <code key="run" className="break-all font-mono text-sm">{manifest.run_id}</code>],
      ]
      const coverage: [string, string, string][] = [
        ['Training and validation curves', 'Every epoch, 1 to ' + manifest.training.epochs_target, 'Slider and replay'],
        ['Full validation set', 'Every tenth epoch and the last', 'Slider that stops only at those epochs'],
        ['Gradients', 'Every epoch, 0 to ' + manifest.training.epochs_target, 'Slider and replay'],
        ['Final training error, test accuracy, confusion matrices', 'Final checkpoint only', 'Static comparison'],
        ['Loss landscapes', 'Final checkpoint only', 'Rotate, zoom and pick a point'],
        ['Feature maps, Grad-CAM, probes', 'Final checkpoint only', 'Choose image, layer and channel'],
        ['Switched-off channels and branches', 'Final checkpoint, one at a time', 'On and off'],
      ]
      return <>
        <Part title="The four networks">
          <p>All four follow the CIFAR design from the original ResNet paper: one convolution, three stages of equal length, an average over the image, and a final classifier. The stages work at {[[16, 32, 32], [32, 16, 16], [64, 8, 8]].map(shapeText).join(', then ')} (channels × height × width).</p>
          <div className="overflow-x-auto"><table className="w-full text-sm sm:text-[15px]"><thead><tr className="text-left text-tx3"><th scope="col" className="py-2 font-normal">Network</th><th scope="col" className="text-right font-normal">Blocks per stage</th><th scope="col" className="text-right font-normal">Parameters</th></tr></thead>
            <tbody>{summaries.map((row) => <tr key={row.model} className="border-t border-line"><th scope="row" className="py-2 text-left font-medium" style={{ color: MODELS[row.model].ink }}>{MODELS[row.model].name}</th><td className="text-right">{(row.depth - 2) / 6}</td><td className="text-right">{number(row.parameters)}</td></tr>)}</tbody></table></div>
          <p>A plain and a residual network of the same depth have exactly the same number of parameters. The shortcuts are the only difference.</p>
        </Part>
        <Part title="Training"><dl className="space-y-2.5">{rows.map(([label, value]) => <div key={label} className="grid gap-x-6 sm:grid-cols-[8rem_minmax(0,1fr)]"><dt className="text-tx3">{label}</dt><dd className="text-tx">{value}</dd></div>)}</dl></Part>
        <Part title="What was measured, and when">
          <p>A figure offers a time control only where a history was recorded.</p>
          <div className="overflow-x-auto"><table className="w-full text-[13px] sm:text-[15px]"><thead><tr className="text-left text-tx3">{['Measurement', 'Recorded at', 'What you can do'].map((text) => <th key={text} scope="col" className="py-2 pr-4 font-normal">{text}</th>)}</tr></thead>
            <tbody>{coverage.map(([what, when, use]) => <tr key={what} className="border-t border-line align-top"><th scope="row" className="py-2.5 pr-4 text-left font-medium text-tx">{what}</th><td className="py-2.5 pr-4">{when}</td><td className="py-2.5">{use}</td></tr>)}</tbody></table></div>
          <p>In total: {number(quality.history_rows)} epoch records, {number(quality.gradient_rows)} gradient records, {quality.feature_image_model_pairs} image and network pairs with feature maps, and {quality.linear_probes} probes.</p>
        </Part>
        <Part title="How each measurement works">
          <Method term="Training and validation curves">Training error in the curves comes from a fixed subset of 2,048 training images, and validation error from a fixed subset of 2,000. The final results use the full sets, so the last point of a curve can differ slightly from the final value.</Method>
          <Method term="Gradients">After each epoch, and once before training, gradients were computed on the same batch of 32 training images. L2 is the square root of the summed squares. RMS is the square root of their mean.</Method>
          <Method term="Loss landscapes">Around the final weights, the loss was evaluated on {number(manifest.landscape.samples_per_point)} training images at {manifest.landscape.grids_per_model.Plain20} × {manifest.landscape.grids_per_model.Plain20} points along two random directions. Each filter in a direction is rescaled to the size of the trained filter. Batch normalization stays in evaluation mode.</Method>
          <Method term="Feature maps">For each of {manifest.demo_images} test images and each layer, the {manifest.features.topk} channels that vary most across the image were stored. Values are kept in 256 steps between the minimum and maximum of each map, so displayed values are approximate.</Method>
          <Method term="Switching off channels and branches">One channel of one convolution, or the layers of one residual block, is set to zero. The rest of the network then runs as usual, and the new prediction is recorded. The image does not change.</Method>
          <Method term="Grad-CAM">Computed at the last block for the score of the true class. It marks regions associated with that score.</Method>
          <Method term="Linear probes">A linear classifier is trained on the features at one position with 5,000 images and checked on 2,000 validation images.</Method>
        </Part>
        <Part title="Limits of this evidence"><ul className="list-disc space-y-2 pl-5">
          <li>Each network was trained once. The results show what happened in these runs and carry no statistical significance across seeds.</li>
          <li>One dataset of small images and one training schedule were used. The schedule is close to the original paper’s, but does not reproduce it exactly.</li>
          <li>Gradients come from a single batch of 32 images. Gradient size and training success are separate measurements.</li>
          <li>A loss landscape is a two-dimensional slice around one set of weights.</li>
          <li>ResNet-56 starts from an unusually high loss on the gradient batch at epoch 0, which makes its gradients at that epoch very large.</li>
          <li>You can explore the recorded images only. New images would need a running network.</li></ul></Part>
        <Part title="References"><ul className="space-y-4">{papers.map(([title, authors, url]) => <li key={url}><a href={url}>{title}</a><span className="block text-[15px] text-tx3">{authors}</span></li>)}</ul>
          <p>The network view takes inspiration from <a href="https://poloclub.github.io/cnn-explainer/">CNN Explainer</a>.</p></Part>
      </>
    }}</DataState>
  </>
}
