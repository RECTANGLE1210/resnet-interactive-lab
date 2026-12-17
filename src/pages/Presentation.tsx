import { lazy, Suspense, useEffect, useState } from 'react'
import { Btn } from '../components/controls/Controls'
import { cn, Empty, Figure } from '../components/layout/Panels'
import { ArchDiagram } from '../components/network/ArchDiagram'
import { ResidualPlayground } from '../components/network/ResidualBlock'
import { DataState } from '../components/scientific/DataState'
import { FinalTrainingError } from '../features/degradation/FinalResults'
import { TrainingHistory } from '../features/degradation/TrainingHistory'
import { useResource } from '../hooks/useResource'
import { modelLayers } from '../lib/data/adapters/experiment'
import { repository } from '../lib/data/loader'
import { MODELS } from '../lib/data/modelIds'
import { percentage } from '../lib/format'

const GradientExplorer = lazy(() => import('./GradientLab').then((page) => ({ default: page.GradientExplorer })))
const LandscapeExplorer = lazy(() => import('./LandscapeLab').then((page) => ({ default: page.LandscapeExplorer })))
const FeatureExplorer = lazy(() => import('./FeatureLab').then((page) => ({ default: page.FeatureExplorer })))

const SCENES = [
  'Why do residual networks work?',
  'What changes when we add a shortcut?',
  'Does depth hurt plain networks?',
  'Where does the gradient go?',
  'What does the loss landscape look like?',
  'What if we silence one channel?',
  'What did we learn?',
]

export default function Presentation({ exit }: { exit: () => void }) {
  const [scene, setScene] = useState(0)
  const [revision, setRevision] = useState(0)
  const move = (delta: number) => setScene((old) => Math.max(0, Math.min(SCENES.length - 1, old + delta)))

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); exit(); return }
      // Arrow keys belong to a slider, a plot or a selected layer while one of those has focus.
      if (event.defaultPrevented || (event.target instanceof Element && event.target.closest('input, select, textarea, canvas, svg, [contenteditable]'))) return
      if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); move(1) }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); move(-1) }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [exit])

  return <main className="fixed inset-0 z-50 flex min-w-0 flex-col bg-bg" aria-label="Presentation">
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden" key={scene + '/' + revision}>
      <div className="mx-auto max-w-[1360px] px-5 pb-8 pt-6 sm:px-10">
        <h1 className="mb-6 text-[2rem] leading-tight sm:text-[2.75rem]">{SCENES[scene]}</h1>
        <Suspense fallback={<Empty kind="loading" height={400} />}><Scene index={scene} /></Suspense>
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-5 py-2.5 sm:px-10">
      <Btn disabled={scene === 0} onClick={() => move(-1)}>Previous</Btn>
      <nav aria-label="Scenes" className="flex flex-1 justify-center gap-1">{SCENES.map((title, index) => <button key={title} type="button" aria-label={'Scene ' + (index + 1) + ', ' + title} aria-current={index === scene ? 'step' : undefined} onClick={() => setScene(index)}
        className={cn('h-8 min-w-6 rounded-[3px] text-sm sm:min-w-8', index === scene ? 'bg-tx text-white' : 'text-tx2 hover:bg-surf2')}>{index + 1}</button>)}</nav>
      <Btn onClick={() => setRevision((old) => old + 1)}>Reset scene</Btn><Btn onClick={exit}>Exit</Btn>
      <Btn primary disabled={scene === SCENES.length - 1} onClick={() => move(1)}>Next</Btn>
    </div>
  </main>
}

function Scene({ index }: { index: number }) {
  if (index === 0) return <ResidualPlayground />
  if (index === 3) return <GradientExplorer compactView />
  if (index === 4) return <LandscapeExplorer compactView />
  if (index === 5) return <FeatureExplorer compactView />
  return <DataScene index={index} />
}

function DataScene({ index }: { index: number }) {
  const [resource, retry] = useResource('presentation', () => Promise.all([repository.getModelSummaries(), repository.getLayerCatalog(), repository.getTrainingHistory()]))
  return <DataState resource={resource} retry={retry} height={420}>{([summaries, catalog, history]) => {
    const of = (id: string) => summaries.find((row) => row.model === id)!
    if (index === 1) return <div className="space-y-8">{(['Plain56', 'ResNet56'] as const).map((id) => <div key={id}>
      <p className="text-xl"><span className="font-medium" style={{ color: MODELS[id].ink }}>{MODELS[id].name}</span> <span className="text-tx3">{of(id).parameters.toLocaleString('en-US')} parameters</span></p>
      <div className="overflow-x-auto"><div className="min-w-[640px]"><ArchDiagram skip={MODELS[id].skip} blocks={modelLayers(catalog, id, 'block')} /></div></div></div>)}
      <p className="text-xl text-tx2">The layers and the parameter counts match. Only the shortcuts are new.</p></div>
    if (index === 2) return <div className="space-y-8"><Figure><FinalTrainingError summaries={summaries} /></Figure><Figure><TrainingHistory history={history} height={340} /></Figure></div>
    const best = summaries.reduce((winner, row) => winner.final_test.accuracy > row.final_test.accuracy ? winner : row)
    return <ol className="max-w-[56rem] space-y-6 font-serif text-[1.5rem] leading-snug">
      <li>With 56 layers, the plain network ended at {percentage(of('Plain56').final_train.error)} training error and the residual one at {percentage(of('ResNet56').final_train.error)}.</li>
      <li>A shortcut adds a second route for the gradient. In the first epochs after the start, the gradient at the first block of ResNet-56 was several times larger than in Plain-56.</li>
      <li>Around the finished networks, the sampled slices have different shapes. They are local views and do not show the whole terrain.</li>
      <li>Setting a single channel to zero can change an answer, which shows that these internal features matter.</li>
      <li>{MODELS[best.model].name} reached the highest test accuracy, {best.final_test.accuracy.toFixed(2)}%. Each network was trained once.</li>
    </ol>
  }}</DataState>
}
