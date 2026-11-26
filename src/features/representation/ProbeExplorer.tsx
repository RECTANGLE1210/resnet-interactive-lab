import { useState } from 'react'
import { LineChart } from '../../components/charts/LineChart'
import { ModelSelect } from '../../components/controls/Controls'
import { Empty, Panel, SectionTitle, Stat } from '../../components/layout/Panels'
import { DataState } from '../../components/scientific/DataState'
import { useResource } from '../../hooks/useResource'
import { repository } from '../../lib/data/loader'
import { MODELS, type ModelId } from '../../lib/data/modelIds'
import type { LinearProbe } from '../../types/experiments'

export function ProbeExplorer({ initial }: { initial: ModelId }) {
  const [model, setModel] = useState(initial)
  const [resource, retry] = useResource('probes', repository.getLinearProbes)
  return <>
    <SectionTitle k="G" sub="Probe validation accuracy estimates how linearly separable the class information is at each recorded representation.">Linear probe explorer</SectionTitle>
    <Panel right={<ModelSelect value={model} onChange={setModel} />}>
      <DataState resource={resource} retry={retry}>{(values) => <ProbeChart key={model} model={model} rows={values.filter((row) => row.model === model)} />}</DataState>
    </Panel>
  </>
}

function ProbeChart({ model, rows }: { model: ModelId; rows: LinearProbe[] }) {
  const [index, setIndex] = useState(0)
  const row = rows[index]
  if (!row) return <Empty text="No linear probes were recorded for this model." />
  const boundaries = rows.flatMap((point, n) => !n || point.stage !== rows[n - 1].stage ? [n] : [])
  return <>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-tx2">{rows.length} measured positions</span>
      <label className="text-sm">Probe position <select className="rounded border border-line bg-bg p-1 font-mono" aria-label="Probe position" value={index} onChange={(e) => setIndex(+e.target.value)}>{rows.map((point, n) => <option key={point.layer_id} value={n}>{point.layer_id}</option>)}</select></label></div>
    <LineChart x0={0} x1={rows.length - 1} series={[{ id: model, ...MODELS[model], ys: rows.map((point) => point.validation_accuracy) }]}
      cursor={index} onCursor={setIndex} seps={boundaries} yLabel="Validation accuracy (%)" xLabel="Probe position" summary="Measured linear probe accuracies" yFmt={(value) => value.toFixed(2) + '%'} />
    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat k="Accuracy" v={row.validation_accuracy.toFixed(2) + '%'} /><Stat k="Feature dimension" v={row.features} />
      <Stat k="Training samples" v={row.train_samples.toLocaleString()} /><Stat k="Validation samples" v={row.validation_samples.toLocaleString()} /></div>
    {row.layer_id === 'stem' && <p className="mt-2 text-sm text-tx2">The stem probe uses the stem representation after its processing operations.</p>}
  </>
}
