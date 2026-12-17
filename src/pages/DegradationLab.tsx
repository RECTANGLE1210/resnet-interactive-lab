import { useState } from 'react'
import { useApp } from '../app/AppProvider'
import { DepthSelector } from '../components/controls/Controls'
import { Details, Disclosure, Figure, Opening, Section, shapeText } from '../components/layout/Panels'
import { ArchDiagram } from '../components/network/ArchDiagram'
import { DataState } from '../components/scientific/DataState'
import { Confusion } from '../features/degradation/Confusion'
import { FinalTestAccuracy, FinalTrainingError } from '../features/degradation/FinalResults'
import { TrainingHistory } from '../features/degradation/TrainingHistory'
import { useResource } from '../hooks/useResource'
import { modelLayers } from '../lib/data/adapters/experiment'
import { repository } from '../lib/data/loader'
import { MODELS, modelOf } from '../lib/data/modelIds'
import { compact, percentage } from '../lib/format'
import type { ModelSummary, TrainingRecord } from '../types/experiments'

export default function DegradationLab() {
  const [data, retry] = useResource('degradation', () => Promise.all([repository.getTrainingHistory(), repository.getModelSummaries()]))
  return <>
    <Opening number={1} title="When deeper becomes worse">
      <p>Adding layers gives a network more capacity, but it can also make the network harder to train. All four networks here trained for the same number of epochs, or passes through the training images.</p>
    </Opening>
    <DataState resource={data} retry={retry} height={420}>{([history, summaries]) => <Results history={history} summaries={summaries} />}</DataState>
  </>
}

function Results({ history, summaries }: { history: TrainingRecord[]; summaries: ModelSummary[] }) {
  const final = (id: string) => summaries.find((row) => row.model === id)!
  const epochs = final('Plain56').epochs
  return <>
    <Figure caption={<>Final training error after {epochs} epochs, measured once per network on the full training set. This gap is called <strong className="font-medium text-tx2">degradation</strong>: the deeper plain network fits its own training data less well. One run per network was recorded, so other seeds may give different sizes.</>}>
      <FinalTrainingError summaries={summaries} />
    </Figure>

    <Section title="Watch the gap open during training" intro={<p>Drag along the chart, or replay the recorded epochs. The deep plain network is behind the shallow one at every recorded epoch. Switch to <strong>ResNet: 20 vs 56</strong>: those two trade places early on, and the deeper one finishes ahead.</p>}>
      <Figure><TrainingHistory history={history} /></Figure>
    </Section>

    <Section title="How well do they handle new images?" intro={<>
      <p><strong>Training error</strong> tells you how well a network fits the images it learned from. <strong>Test accuracy</strong> tells you how well the finished network classifies {final('Plain56').final_test.n.toLocaleString('en-US')} images it has never seen.</p>
      <p>Each arrow runs from 20 to 56 layers.</p></>}>
      <Figure caption={<>Final test accuracy at epoch {epochs}. It was recorded only for the finished networks, so there is no curve to replay. The order can look like overfitting, but an overfitted network would fit its training images well. Plain-56 does worse on both.</>}>
        <FinalTestAccuracy summaries={summaries} />
      </Figure>
    </Section>

    <Details>
      <Disclosure title="All final measurements" hint="loss, accuracy and parameter counts"><FinalTable summaries={summaries} /></Disclosure>
      <Disclosure title="Every recorded training measurement" hint="including the sparse full-validation checks"><Figure><TrainingHistory history={history} every start="all" height={360} /></Figure></Disclosure>
      <Disclosure title="Which classes get confused?" hint="test-set confusion matrices"><ConfusionDetail /></Disclosure>
      <Disclosure title="The four architectures" hint="blocks, stages and shortcuts"><Architecture summaries={summaries} /></Disclosure>
    </Details>
  </>
}

function FinalTable({ summaries }: { summaries: ModelSummary[] }) {
  const columns = ['Parameters', 'Training loss', 'Training error', 'Validation accuracy', 'Test loss', 'Test accuracy', 'Training − test accuracy']
  return <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Final measurements table">
    <table className="w-full min-w-[820px] text-sm"><thead><tr className="text-left text-tx2"><th scope="col" className="py-2 pr-3 font-normal">Network</th>{columns.map((text) => <th key={text} scope="col" className="px-3 py-2 text-right font-normal">{text}</th>)}</tr></thead>
      <tbody>{summaries.map((row) => <tr key={row.model} className="border-t border-line [&>td]:px-3 [&>td]:py-2.5 [&>td]:text-right">
        <th scope="row" className="pr-3 text-left font-medium" style={{ color: MODELS[row.model].ink }}>{MODELS[row.model].name}</th>
        <td>{row.parameters.toLocaleString('en-US')}</td><td>{compact(row.final_train.loss)}</td><td>{percentage(row.final_train.error)}</td><td>{row.final_val.accuracy.toFixed(2)}%</td><td>{compact(row.final_test.loss)}</td><td>{row.final_test.accuracy.toFixed(2)}%</td>
        <td>{(row.final_train.accuracy - row.final_test.accuracy).toFixed(2)} points</td></tr>)}</tbody></table>
    <p className="mt-3 text-sm text-tx3">Measured at the final checkpoint on 45,000 training, 5,000 validation and 10,000 test images.</p>
  </div>
}

function ConfusionDetail() {
  const [data, retry] = useResource('confusion', repository.getConfusionMatrices)
  return <DataState resource={data} retry={retry}>{(confusion) => <Confusion {...confusion} initial="Plain56" />}</DataState>
}

function Architecture({ summaries }: { summaries: ModelSummary[] }) {
  const { depth, setDepth } = useApp()
  const [data, retry] = useResource('catalog', repository.getLayerCatalog)
  const [block, setBlock] = useState(1)
  return <DataState resource={data} retry={retry}>{(catalog) => {
    const blocks = modelLayers(catalog, modelOf(true, depth), 'block')
    const selected = blocks[Math.min(block, blocks.length) - 1]
    return <div className="space-y-5">
      <DepthSelector value={depth} onChange={setDepth} />
      {[false, true].map((skip) => {
        const id = modelOf(skip, depth)
        return <div key={id}><p className="text-sm"><span className="font-medium" style={{ color: MODELS[id].ink }}>{MODELS[id].name}</span> <span className="text-tx3">{summaries.find((row) => row.model === id)!.parameters.toLocaleString('en-US')} parameters</span></p>
          <div className="overflow-x-auto"><div className="min-w-[680px]"><ArchDiagram skip={skip} blocks={modelLayers(catalog, id, 'block')} selected={selected.layer_id} onSelect={(layer) => setBlock(blocks.findIndex((item) => item.layer_id === layer) + 1)} /></div></div></div>
      })}
      <p className="text-sm text-tx2"><code className="font-mono">{selected.layer_id}</code> outputs {shapeText(selected.shape)} values (channels × height × width). Both networks use Conv → BN → ReLU → Conv → BN in each block, and the residual one adds the shortcut before the last ReLU. The pairs have equal parameter counts, so the shortcuts add none.</p>
    </div>
  }}</DataState>
}
