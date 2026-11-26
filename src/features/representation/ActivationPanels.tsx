import { useState } from 'react'
import { grayscale, viridis } from '../../components/charts/Heatmap'
import { Seg } from '../../components/controls/Controls'
import { cn, Empty, Panel, SectionTitle } from '../../components/layout/Panels'
import { formatProbability } from '../../lib/data/adapters/experiment'
import { dataUrl } from '../../lib/data/loader'
import type { DemoImage, FeatureFile } from '../../types/experiments'
import { EncodedHeatmap } from './EncodedHeatmap'

export function ActivationPanel({ feature, image, layerId, channelId, choose }: {
  feature: FeatureFile; image: DemoImage; layerId: string; channelId: number | null; choose: (id: number) => void;
}) {
  const layer = feature.activation_layers.find((entry) => entry.layer_id === layerId)
  const selected = layer?.channels.find((channel) => channel.channel === channelId) ?? layer?.channels[0]
  return <>
    <SectionTitle k="C" sub="Recorded channels were selected by spatial standard deviation.">Activation map viewer</SectionTitle>
    <Panel title={layerId}>
      {!layer || !selected ? <Empty text="No activation channels are available at this layer." /> : <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{layer.channels.map(({ channel, map, spatial_std }) => (
          <button key={channel} aria-pressed={channel === selected.channel} aria-label={'Channel ' + channel} onClick={() => choose(channel)}
            className={cn('min-w-0 rounded border p-2 text-left hover:border-r20', channel === selected.channel ? 'border-r20 bg-surf2' : 'border-line')}>
            <div className="aspect-square"><EncodedHeatmap map={map} label={'Activation channel ' + channel} signed fill /></div>
            <div className="mt-1 font-mono text-sm">Channel {channel}</div>
            <div className="font-mono text-xs text-tx2">σ {spatial_std.toPrecision(4)}<br />{map.min.toPrecision(4)} to {map.max.toPrecision(4)}</div>
          </button>
        ))}</div>
        <div className="mt-4 flex flex-wrap items-start gap-4 border-t border-line pt-4">
          <div><img src={dataUrl(image.image_path)} width={168} height={168} alt={'Original CIFAR-10 ' + image.label} className="pixelated max-w-full rounded" />
            <p className="mt-2 text-xs text-tx2">Original input · {image.image_id}</p></div>
          <EncodedHeatmap map={selected.map} label={'Channel ' + selected.channel + ' activation'} size={200} signed legend inspect />
        </div>
      </>}
    </Panel>
  </>
}

export function GradCamPanel({ feature, image }: { feature: FeatureFile; image: DemoImage }) {
  const [opacity, setOpacity] = useState(0.6)
  const [colors, setColors] = useState<'viridis' | 'gray'>('viridis')
  const cmap = colors === 'gray' ? grayscale : viridis
  const url = dataUrl(image.image_path)
  return <>
    <SectionTitle k="D" sub="Spatial attribution of the true-class logit at the final block.">Grad-CAM</SectionTitle>
    <Panel title={feature.gradcam.target_label + ' target'} right={<Seg label="Colormap" value={colors} onChange={setColors} options={[{ v: 'viridis', l: 'Viridis' }, { v: 'gray', l: 'Grayscale' }]} />}>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><h4 className="mb-2 text-sm">Original</h4><img src={url} alt={'Original CIFAR-10 ' + image.label} width={170} height={170} className="pixelated max-w-full rounded" /></div>
        <div><h4 className="mb-2 text-sm">Recorded Grad-CAM</h4><EncodedHeatmap map={feature.gradcam.map} label="Recorded Grad-CAM heatmap" size={170} cmap={cmap} legend /></div>
        <div><h4 className="mb-2 text-sm">Overlay</h4><div className="relative aspect-square w-[170px] max-w-full">
          <img src={url} width={170} height={170} alt={'CIFAR-10 ' + image.label + ' with Grad-CAM overlay'} className="pixelated h-full w-full rounded" />
          <div className="absolute inset-0" style={{ opacity }}><EncodedHeatmap map={feature.gradcam.map} label="Grad-CAM overlay" cmap={cmap} fill /></div>
        </div></div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm"><label className="flex flex-wrap items-center gap-2">Overlay opacity
        <input aria-label="Overlay opacity" type="range" min="0" max="1" step=".05" value={opacity} onChange={(event) => setOpacity(+event.target.value)} />
        <span className="font-mono">{Math.round(100 * opacity)}%</span></label>
        <span>Prediction {feature.prediction.pred_label} · {formatProbability(feature.prediction.probabilities[feature.prediction.pred_id])}</span>
      </div>
    </Panel>
  </>
}
