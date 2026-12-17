import { useState } from 'react'
import { LineChart } from '../../components/charts/LineChart'
import { DepthSelector } from '../../components/controls/Controls'
import { Empty } from '../../components/layout/Panels'
import { DataState } from '../../components/scientific/DataState'
import { useResource } from '../../hooks/useResource'
import { repository } from '../../lib/data/loader'
import { MODELS, modelOf, type Depth } from '../../lib/data/modelIds'
import type { LinearProbe } from '../../types/experiments'
import { layerTitle } from './selection'

/** Final-checkpoint probe accuracy by position. The horizontal axis is depth, not time. */
export function ProbeExplorer({ initial }: { initial: Depth }) {
  const [depth, setDepth] = useState(initial)
  const [resource, retry] = useResource('probes', repository.getLinearProbes)
  return <div>
    <p className="prose-text mb-5">A linear probe is a simple classifier trained on the features at one position of the finished network. High accuracy means that the classes are already easy to separate there.</p>
    <DepthSelector value={depth} onChange={setDepth} />
    <div className="mt-5"><DataState resource={resource} retry={retry} height={360}>{(values) => <ProbeChart key={depth} depth={depth} rows={values} />}</DataState></div>
  </div>
}

function ProbeChart({ depth, rows }: { depth: Depth; rows: LinearProbe[] }) {
  const [index, setIndex] = useState(0)
  const series = [false, true].map((skip) => {
    const model = modelOf(skip, depth)
    const own = rows.filter((row) => row.model === model)
    return { id: model, ...MODELS[model], own, xs: own.map((_, i) => i), ys: own.map((row) => row.validation_accuracy) }
  })
  const positions = series[0].own
  if (!positions.length) return <Empty text="No linear probes were recorded for this depth." />
  const stages = positions.flatMap((row, i) => i && row.stage !== positions[i - 1].stage ? [{ x: i, label: 'stage ' + row.stage.at(-1) }] : [])
  const name = (i: number) => positions[i]?.layer_id === 'stem' ? 'After the first layer' : layerTitle(positions[i]?.layer_id ?? '').replace(', output', '') + ' of stage ' + positions[i]?.stage.at(-1)
  return <>
    <LineChart series={series} domain={[0, positions.length - 1]} yDomain={[0, 100]} cursor={index} onCursor={setIndex} marks={stages} xLabel="Position" yLabel="Probe validation accuracy" unit="%"
      format={(value) => value.toFixed(2) + '%'} xFormat={name} xTicks={[]} summary="Measured linear probe accuracies" height={340} />
    <label className="mt-3 flex items-center gap-2.5 text-sm text-tx2">Position <select className="field text-tx" aria-label="Probe position" value={index} onChange={(event) => setIndex(Number(event.target.value))}>{positions.map((row, i) => <option key={row.layer_id} value={i}>{name(i)}</option>)}</select></label>
    <p className="mt-3 text-sm text-tx3">Each probe was trained on {positions[index].train_samples.toLocaleString('en-US')} images and checked on {positions[index].validation_samples.toLocaleString('en-US')}. All probes use the final checkpoint. Guessing would give 10%.</p>
  </>
}
