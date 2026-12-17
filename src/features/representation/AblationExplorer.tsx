import { useState } from 'react'
import { ProbBars } from '../../components/charts/ProbBars'
import { Btn } from '../../components/controls/Controls'
import { Empty, Formula, Panel, SectionTitle, Stat } from '../../components/layout/Panels'
import { DataState } from '../../components/scientific/DataState'
import { useResource } from '../../hooks/useResource'
import { formatProbability, selectIntervention, selectionKey } from '../../lib/data/adapters/experiment'
import { repository, dataUrl } from '../../lib/data/loader'
import { MODELS, type ModelId } from '../../lib/data/modelIds'
import type { AblationFile, DemoImage, Layer } from '../../types/experiments'
import { ExploreFurther } from '../../components/layout/Learning'
import { EncodedHeatmap } from './EncodedHeatmap'

export const GUIDE = { model: 'ResNet56', image: 'test_24', layer: 'conv1', channel: 3 } as const

export function AblationExplorer({ model, image, layer, classes, channel, setChannel }: {
  model: ModelId; image: DemoImage; layer: Layer; classes: string[];
  channel: number | null; setChannel: (channel: number) => void;
}) {
  const [resource, retry] = useResource(model + '/' + image.image_id, () => repository.getAblations(model, image.image_id))
  return <>
    <SectionTitle k={layer.kind === 'block' ? 'F' : 'E'} sub="Inspect the prediction and downstream changes from one recorded intervention.">What happens if we remove this channel?</SectionTitle>
    <DataState resource={resource} retry={retry}>{(file) => <AblationPanel file={file} image={image} layer={layer} classes={classes}
      channel={channel} setChannel={setChannel} />}</DataState>
  </>
}

function AblationPanel({ file, image, layer, classes, channel, setChannel }: {
  file: AblationFile; image: DemoImage; layer: Layer; classes: string[];
  channel: number | null; setChannel: (channel: number) => void;
}) {
  const branch = layer.kind === 'block'
  const available = file.ablations.filter((row) => row.layer_id === layer.layer_id && row.type === (branch ? 'residual_branch_zero' : 'conv_output_channel_zero'))
  const channels = available.flatMap((row) => row.channel === null ? [] : [row.channel])
  const channelId = branch ? null : channel ?? channels[0]
  const intervention = channelId === undefined ? undefined : selectIntervention(available, layer.layer_id, channelId)
  const key = selectionKey(file.model, image.image_id, layer.layer_id, channelId ?? null)
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [expanded, expand] = useState(false)
  const off = key === activeKey && intervention !== undefined
  const result = off ? intervention : undefined
  const guided = file.model === GUIDE.model && image.image_id === GUIDE.image && layer.layer_id === GUIDE.layer && channelId === GUIDE.channel
  const probabilities = result?.prob_after ?? file.baseline.probabilities
  const predictionId = result?.pred_after_id ?? file.baseline.pred_id
  const prediction = result?.pred_after ?? file.baseline.pred_label
  const toggle = (disable: boolean) => {
    setActiveKey(disable ? key : null)
  }

  return <Panel title={branch ? 'Residual branch ablation' : 'Channel ablation'} right={<>
    <Btn primary disabled={!intervention || off} onClick={() => toggle(true)}>{branch ? 'Disable residual branch' : 'Disable selected channel'}</Btn>
    <Btn disabled={!off} onClick={() => toggle(false)}>Reset intervention</Btn>
  </>}>
    {guided && <p className="mb-3 rounded border border-skip/50 px-3 py-2 text-sm text-skip">Guided demonstration · {MODELS[file.model].name} · {image.image_id} · {intervention?.ablation_id}</p>}
    {branch && <Formula caption="The intervention zeros F(x) and preserves S(x).">ReLU(F(x) + S(x))</Formula>}
    {!intervention && <Empty text={branch && !MODELS[file.model].skip ? 'Residual branch ablation is unavailable for plain CNNs.' : 'No intervention was recorded for this selection.'} />}
    {channels.length > 0 && <label className="my-3 flex flex-wrap items-center gap-2 text-sm">Recorded channel <select aria-label="Recorded ablation channel" className="rounded border border-line bg-bg p-2 font-mono" value={channels.includes(channelId ?? -1) ? channelId ?? '' : ''}
      onChange={(event) => { toggle(false); setChannel(+event.target.value) }}>{!channels.includes(channelId ?? -1) && <option value="">Choose a recorded channel</option>}{channels.map((id) => <option value={id} key={id}>{id}</option>)}</select></label>}
    <div className="mt-3 grid gap-4 lg:grid-cols-[210px_1fr_1fr]">
      <div className="space-y-2"><img src={dataUrl(image.image_path)} alt={'Original CIFAR-10 ' + image.label} width={96} height={96} className="pixelated h-24 w-24 rounded" />
        <p className="text-xs text-tx2">Original input · {image.image_id} · true class {image.label}</p>
        <Stat k="Current prediction" v={<span data-testid="current-prediction">{prediction} · {formatProbability(probabilities[predictionId])}</span>} color={off ? '#b91c1c' : '#15803d'} />
        {off && !branch && <div className="flex items-center gap-3 rounded border border-neg/70 bg-bg p-3 text-sm text-neg">
          <div className="aspect-square w-12 shrink-0 rounded border border-line bg-black" role="img" aria-label="Disabled activation channel, all positions zero" />
          <span>Channel {channelId} is zeroed across all {layer.shape[1]} × {layer.shape[2]} positions.</span>
        </div>}
      </div>
      <div><h4 className="mb-2 text-sm font-medium text-tx2">Before · {file.baseline.pred_label} · {formatProbability(file.baseline.probabilities[file.baseline.pred_id])}</h4>
        <ProbBars probs={file.baseline.probabilities} names={classes} top={expanded ? undefined : 3} highlight={file.baseline.pred_id} trueIdx={image.label_id} /></div>
      <div><h4 className="mb-2 text-sm font-medium text-tx2">{off ? 'After' : 'Current'} · {prediction} · {formatProbability(probabilities[predictionId])}</h4>
        <ProbBars probs={probabilities} names={classes} top={expanded ? undefined : 3} highlight={predictionId} trueIdx={image.label_id} /></div>
    </div>
    <Btn className="mt-3" onClick={() => expand(!expanded)}>{expanded ? 'Show top classes' : 'Show all intervention probabilities'}</Btn>
    {result && <><p className="mt-3 text-sm font-medium">{image.label} probability after · {formatProbability(result.true_class_prob_after)}. Change · {(100 * result.delta_true_prob_after_minus_before).toPrecision(6)} percentage points.</p>
    <ExploreFurther title="Downstream activation changes"><div className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-[1fr_auto]">
      <div className="grid grid-cols-2 gap-3">
        <Stat k={image.label + ' probability after'} v={formatProbability(result.true_class_prob_after)} />
        <Stat k="True-class change" v={(100 * result.delta_true_prob_after_minus_before).toPrecision(6) + ' pp'} />
        <Stat k="Prediction changed" v={result.prediction_changed ? 'Yes' : 'No'} />
        <Stat k="Downstream feature RMS Δ" v={result.downstream_feature_delta_rms.toPrecision(8)} />
        <Stat k="Downstream mean absolute Δ" v={result.downstream_change_mean_abs.toPrecision(8)} />
      </div>
      <EncodedHeatmap map={result.downstream_mean_abs_change_map} label="Downstream mean absolute activation change" legend />
    </div></ExploreFurther></>}
  </Panel>
}
