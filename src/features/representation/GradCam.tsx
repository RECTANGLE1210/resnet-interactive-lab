import { useState } from 'react'
import { viridis } from '../../components/charts/Heatmap'
import { dataUrl } from '../../lib/data/loader'
import { MODELS } from '../../lib/data/modelIds'
import type { DemoImage, FeatureFile } from '../../types/experiments'
import { EncodedHeatmap } from './EncodedHeatmap'

export function GradCam({ feature, image }: { feature: FeatureFile; image: DemoImage }) {
  const [opacity, setOpacity] = useState(0.55)
  const url = dataUrl(image.image_path)
  const { target_label: target, map } = feature.gradcam
  const wrong = feature.prediction.pred_id !== feature.gradcam.target_class
  return <div>
    <p className="prose-text mb-5">Grad-CAM marks the regions of the image associated with the score for <strong>{target}</strong>, the true class, at the last block of {MODELS[feature.model].name}. {wrong && <>The network predicts {feature.prediction.pred_label} here, so this map does not explain that answer. </>}It shows association, and does not prove why the network decided.</p>
    <div className="flex flex-wrap gap-6 text-sm text-tx2">
      <figure><img src={url} alt={'Original CIFAR-10 ' + image.label} width={180} height={180} className="pixelated" /><figcaption className="mt-2">Image</figcaption></figure>
      <figure><EncodedHeatmap map={map} label="Recorded Grad-CAM heatmap" size={180} cmap={viridis} /><figcaption className="mt-2">Grad-CAM, from {map.min.toFixed(1)} (dark) to {map.max.toFixed(1)} (bright)</figcaption></figure>
      <figure><div className="relative h-[180px] w-[180px]"><img src={url} alt="" width={180} height={180} className="pixelated" /><div className="absolute inset-0" style={{ opacity }}><EncodedHeatmap map={map} label="Grad-CAM overlay" cmap={viridis} fill /></div></div>
        <figcaption className="mt-1"><label className="flex items-center gap-2">Overlay <input aria-label="Overlay opacity" type="range" min="0" max="1" step=".05" value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} className="w-24" /></label></figcaption></figure>
    </div>
  </div>
}
