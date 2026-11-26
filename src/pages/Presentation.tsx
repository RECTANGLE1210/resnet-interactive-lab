import { lazy, Suspense, useEffect, useState } from 'react'
import { useApp } from '../app/AppProvider'
import { LineChart } from '../components/charts/LineChart'
import { Btn } from '../components/controls/Controls'
import { cn, Empty, Panel } from '../components/layout/Panels'
import { ArchDiagram } from '../components/network/ArchDiagram'
import { DataState } from '../components/scientific/DataState'
import { trainingSeries } from '../features/degradation/training'
import { useResource } from '../hooks/useResource'
import { repository } from '../lib/data/loader'
import { MODELS } from '../lib/data/modelIds'

const GradientExplorer = lazy(() => import('./GradientLab').then((page) => ({ default: page.GradientExplorer })))
const LandscapeExplorer = lazy(() => import('./LandscapeLab').then((page) => ({ default: page.LandscapeExplorer })))
const FeatureExplorer = lazy(() => import('./FeatureLab').then((page) => ({ default: page.FeatureExplorer })))

const questions = [
  'Why do deeper networks need skip connections?',
  'What changes when we add a shortcut?',
  'Does depth hurt plain networks?',
  'Where does the gradient go?',
  'What does the loss landscape look like?',
  'What if we silence one channel?',
  'What did we learn?',
]

export default function Presentation({ exit }: { exit: () => void }) {
  const { reset } = useApp()
  const [scene, change] = useState(0)
  const [revision, advance] = useState(0)
  const move = (delta: number) => change((old) => Math.max(0, Math.min(questions.length - 1, old + delta)))

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); exit(); return }
      if (event.target instanceof Element && event.target.closest('input, select, textarea, canvas, [contenteditable]')) return
      if (event.key === 'ArrowRight') { event.preventDefault(); move(1) }
      if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1) }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [exit])

  return <div className="fixed inset-0 z-50 flex min-w-0 flex-col bg-bg p-8 max-sm:p-4" aria-label="Presentation mode">
    <header className="mb-4 flex flex-wrap items-center gap-3">
      <span className="font-mono text-sm text-skip">SCENE {scene + 1} / {questions.length}</span>
      <div className="flex min-w-24 flex-1 gap-1">{questions.map((question, index) => <button key={question} aria-label={'Scene ' + (index + 1)} aria-current={index === scene ? 'step' : undefined} onClick={() => change(index)}
        className={cn('h-6 flex-1 rounded border-y-8 border-bg', index <= scene ? 'bg-r20' : 'bg-line')} />)}</div>
      <Btn onClick={() => { reset(); advance((old) => old + 1) }}>Reset</Btn><Btn onClick={exit}>Exit</Btn>
    </header>
    <h1 className="text-5xl font-bold tracking-tight max-sm:text-3xl">{questions[scene]}</h1>
    <div className="mt-6 min-h-0 min-w-0 flex-1 overflow-auto p-1" key={scene + '/' + revision}>
      <Suspense fallback={<Empty kind="loading" />}><Scene index={scene} /></Suspense>
    </div>
    <footer className="mt-4 flex justify-between"><Btn disabled={scene === 0} onClick={() => move(-1)}>Previous</Btn><Btn primary disabled={scene === questions.length - 1} onClick={() => move(1)}>Next</Btn></footer>
  </div>
}

function Scene({ index }: { index: number }) {
  if (index === 3) return <GradientExplorer />
  if (index === 4) return <LandscapeExplorer />
  if (index === 5) return <FeatureExplorer startGuided />
  if (index === 2) return <TrainingScene />
  return <SummaryScene index={index} />
}

function TrainingScene() {
  const [resource, retry] = useResource('presentation-history', repository.getTrainingHistory)
  return <DataState resource={resource} retry={retry}>{(history) => <Panel title="Plain-56 and ResNet-56 · recorded training subset error">
    <LineChart series={trainingSeries(history, ['Plain56', 'ResNet56'], 'train_curve_error')} height={360}
      xLabel="Epoch" yLabel="Training subset error (%)" summary="Recorded training subset error by epoch" />
    <p className="text-lg text-tx2">Compare how well the deeper plain and residual models fit the same fixed training subset.</p>
  </Panel>}</DataState>
}

function SummaryScene({ index }: { index: number }) {
  const [resource, retry] = useResource('presentation-summary', () => Promise.all([repository.getManifest(), repository.getModelSummaries()]))
  return <DataState resource={resource} retry={retry}>{([manifest, models]) => {
    const best = models.reduce((winner, model) => winner.final_test.accuracy > model.final_test.accuracy ? winner : model)
    const pair = models.filter((model) => model.depth === 56)
    const [plain, residual] = [pair.find((model) => !model.skip)!, pair.find((model) => model.skip)!]
    if (index === 0) return <Panel note="Illustration of the residual network architecture.">
      <p className="mb-4 text-xl text-tx2">{manifest.models.length} architectures · {manifest.training.epochs_target} epochs · CIFAR-10</p><ArchDiagram skip n={3} />
    </Panel>
    if (index === 1) return <div className="grid gap-3">{[plain, residual].map((model) => <Panel key={model.model} title={MODELS[model.model].name + ' · ' + model.parameters.toLocaleString() + ' parameters'}>
      <ArchDiagram skip={model.skip} n={(model.depth - 2) / 6} /></Panel>)}</div>
    return <Panel>
      <ul className="space-y-4 text-xl text-tx2">
        <li>Final training error at depth 56 was {plain.final_train.error.toFixed(4)}% for the plain network and {residual.final_train.error.toFixed(4)}% for the residual network.</li>
        <li>{MODELS[best.model].name} had the highest test accuracy in this run at {best.final_test.accuracy.toFixed(2)}%.</li>
        <li>Fixed-batch gradients and local loss slices give complementary measurements of the trained models.</li>
        <li>Recorded single-channel interventions show causal effects on specific classifications.</li>
      </ul>
    </Panel>
  }}</DataState>
}
