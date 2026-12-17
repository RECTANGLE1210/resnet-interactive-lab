import { useMemo, useState } from 'react'
import type { Camera } from 'plotly.js'
import { useApp } from '../app/AppProvider'
import { Legend } from '../components/charts/Heatmap'
import { LineChart } from '../components/charts/LineChart'
import { Btn, DepthSelector, Seg, Switch } from '../components/controls/Controls'
import { Details, Disclosure, Figure, Formula, Opening, Section } from '../components/layout/Panels'
import { DataState } from '../components/scientific/DataState'
import { DEFAULT_CAMERA, LandscapePlot, type GridPoint } from '../features/landscape/LandscapePlot'
import { shareBelow } from '../features/landscape/share'
import { useResource } from '../hooks/useResource'
import { useWidth } from '../hooks/useWidth'
import { centerOf, lossAt, lossSlice, nearestCoordinateIndex, scaledValue } from '../lib/data/adapters/experiment'
import { repository } from '../lib/data/loader'
import { MODELS, modelOf } from '../lib/data/modelIds'
import { compact } from '../lib/format'
import type { LossLandscape } from '../types/experiments'

type View = 'surface' | 'contour'
type Side = 0 | 1
const CHANCE_LOSS = Math.log(10)

function supportsWebGL() {
  try { return Boolean(document.createElement('canvas').getContext('webgl')) }
  catch { return false }
}

export default function LandscapeLab() {
  return <>
    <Opening number={3} title="Explore the optimization terrain">
      <p>Take a trained network and nudge all its weights at once. Its loss, a measure of how wrong it is, changes too. Plot the loss for nudges in two directions and you get a terrain, with the trained network at the center.</p>
    </Opening>
    <LandscapeExplorer />
  </>
}

export function LandscapeExplorer({ compactView = false }: { compactView?: boolean }) {
  const { depth, setDepth } = useApp()
  const [resource, retry] = useResource('landscape-' + depth, () => Promise.all([repository.getLandscape(modelOf(false, depth)), repository.getLandscape(modelOf(true, depth))]))
  const [webgl] = useState(supportsWebGL)
  const [view, setView] = useState<View>(() => webgl && !matchMedia('(max-width: 767px)').matches ? 'surface' : 'contour')
  const [revision, setRevision] = useState(0)
  const [message, setMessage] = useState('')
  const fallback = () => { setView('contour'); setMessage('3D drawing stopped working in this browser. The contour map shows the same measurements.') }
  return <>
    <div className="mb-3 flex flex-wrap items-center gap-x-8 gap-y-3">
      <DepthSelector value={depth} onChange={setDepth} />
      <Seg label="View" value={view} onChange={setView} options={[...(webgl ? [{ v: 'surface', l: '3D surface' } as const] : []), { v: 'contour', l: 'Contour map' }]} />
      <Btn onClick={() => { setRevision(revision + 1); setMessage('') }}>Reset view</Btn>
      <p className="text-sm text-tx3">{view === 'surface' ? 'Drag to rotate, scroll or pinch to zoom, and click to pick a point.' : 'Click anywhere on a map to pick a point.'}</p>
    </div>
    {(!webgl || message) && <p role="status" className="mb-3 text-sm text-tx2">{message || 'WebGL is unavailable in this browser, so the same measurements are shown as a contour map.'}</p>}
    <DataState resource={resource} retry={retry} height={560}>{(grids) =>
      <LandscapeWorkspace key={depth + '/' + revision} grids={grids} view={view} onFallback={fallback} compactView={compactView} />}</DataState>
  </>
}

function LandscapeWorkspace({ grids, view, onFallback, compactView }: { grids: LossLandscape[]; view: View; onFallback: () => void; compactView: boolean }) {
  const [container, width] = useWidth(1000)
  const [point, setPoint] = useState<GridPoint>(() => centerOf(grids[0]))
  const [log, setLog] = useState(false)
  const [shared, setShared] = useState(true)
  const [linked, setLinked] = useState(true)
  const [camera, setCamera] = useState<{ side: Side | null; value: Camera }>()
  const [axis, setAxis] = useState<'alpha' | 'beta'>('alpha')
  const first = grids[0]
  const [alpha, beta] = [first.alpha_values[point[0]], first.beta_values[point[1]]]
  const atCenter = alpha === 0 && beta === 0
  const choose = (x: number, y: number) => {
    if (Number.isFinite(x) && Number.isFinite(y)) setPoint([nearestCoordinateIndex(first.alpha_values, x), nearestCoordinateIndex(first.beta_values, y)])
  }
  const transformed = useMemo(() => grids.map(({ loss_grid }) => loss_grid.map((row) => row.map((value) => scaledValue(value, log)))), [grids, log])
  const bounds = useMemo(() => transformed.map((grid): [number, number] => {
    const values = grid.flat().filter((value): value is number => value !== null)
    return values.length ? [log ? Math.min(...values) : 0, Math.max(...values)] : [0, 1]
  }), [transformed, log])
  const both: [number, number] = [Math.min(bounds[0][0], bounds[1][0]), Math.max(bounds[0][1], bounds[1][1])]
  const limits = (side: number) => shared ? both : bounds[side]
  const single = width < 704
  const height = Math.round(Math.max(300, Math.min(single ? width * 0.98 : width * 0.44, compactView ? 430 : 540)))
  const shown = (value: number) => compact(log ? 10 ** value : value)
  const turn = (rotation: number, zoom: number) => {
    const current = camera?.value ?? DEFAULT_CAMERA
    const [x, y, z] = [current.eye.x ?? 1.42, current.eye.y ?? 1.42, current.eye.z ?? 1]
    const angle = Math.atan2(y, x) + rotation
    const distance = Math.min(6, Math.max(0.5, Math.hypot(x, y) * zoom))
    setCamera({ side: null, value: { ...current, eye: { x: distance * Math.cos(angle), y: distance * Math.sin(angle), z: z * zoom } } })
  }
  return <div ref={container}>
    <Figure bare caption={compactView ? undefined : <>Height and color show cross-entropy loss on {first.evaluated_samples.toLocaleString('en-US')} training images, measured at {first.grid_size} × {first.grid_size} points around each finished network. The drawing joins the measured points. Each network has its own pair of random directions, so the same α and β are not the same change in weights.</>}>
      <div className="grid gap-x-6 gap-y-8 md:grid-cols-2">{grids.map((data, side) => {
        const value = lossAt(data, point[0], point[1])
        return <div key={data.model} className="min-w-0 border-line bg-surf max-md:-mx-4 max-md:border-y md:rounded-md md:border">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 px-5 pt-4">
            <h2 className="text-2xl" style={{ color: MODELS[data.model].ink }}>{MODELS[data.model].name}</h2>
            <p className="text-sm text-tx2">{atCenter ? 'Loss at the trained network' : 'Loss at the selected point'} <strong className="text-lg font-semibold text-tx" data-testid={data.model + '-loss'}>{value === undefined ? 'unavailable' : compact(value)}</strong></p>
          </div>
          <LandscapePlot data={data} view={view} z={transformed[side]} point={point} limits={limits(side)} height={height} onPoint={choose}
            onCamera={(next) => { if (linked) setCamera({ side: side as Side, value: next }) }} camera={camera && (camera.side === null || (linked && camera.side !== side)) ? camera.value : undefined} onFallback={onFallback} />
          {!shared && <div className="px-5 pb-4"><Legend label="Loss, own scale" min={shown(bounds[side][0])} max={shown(bounds[side][1])} /></div>}
        </div>
      })}</div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        {shared ? <Legend label={'Loss, same scale for both' + (log ? ', logarithmic' : '')} min={shown(both[0])} max={shown(both[1])} />
          : <p className="text-sm text-neg">Each plot now has its own scale. Their heights and colors cannot be compared.</p>}
        {!atCenter && <p className="flex items-center gap-4 text-sm text-tx2">Selected α {alpha}, β {beta} <Btn onClick={() => setPoint(centerOf(first))}>Back to the center</Btn></p>}
      </div>
    </Figure>

    {!compactView && <>
      <Section title="Cut through the terrain" intro={<p>A slice makes the steepness easier to compare. It follows one direction through the point you picked, and at first it passes through both trained networks.</p>}>
        <Figure>
          <div className="mb-4"><Seg label="Slice along" value={axis} onChange={setAxis} options={[{ v: 'alpha', l: 'α, with β = ' + beta }, { v: 'beta', l: 'β, with α = ' + alpha }]} /></div>
          <LineChart series={grids.map((data) => ({ id: data.model, ...MODELS[data.model], dash: undefined, ...lossSlice(data, axis, point[0], point[1]) }))} domain={[first.alpha_values[0], first.alpha_values[first.grid_size - 1]]} log={log}
            cursor={axis === 'alpha' ? alpha : beta} onCursor={(x) => axis === 'alpha' ? choose(x, beta) : choose(alpha, x)} xTicks={[-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75]}
            xLabel={axis === 'alpha' ? 'α' : 'β'} yLabel="Loss" summary="Measured one-dimensional loss slice" height={340} />
        </Figure>
      </Section>
      <div className="prose-text mt-12 space-y-3">
        <h2 className="text-[1.625rem] text-tx">What the shapes say, and what they do not</h2>
        <p>A network that guesses evenly among ten classes has a loss of about 2.3. In these slices, loss stays below that level over {grids.map((data) => <span key={data.model}><strong>{(shareBelow(data, CHANCE_LOSS) * 100).toFixed(0)}%</strong> of the points for {MODELS[data.model].name}{data === grids[0] ? ' and ' : '. '}</span>)}A larger share means this network tolerates more of these particular changes.</p>
        <p>Each picture is one flat slice through hundreds of thousands of dimensions. Other directions could look different, and the edges here can be very steep for either network. A flatter slice alone does not show that a network classifies new images better.</p>
      </div>
      <Details>
        <Disclosure title="Scales, camera and exact coordinates">
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
              <Seg label="Loss scale" value={log ? 1 : 0} onChange={(next) => setLog(Boolean(next))} options={[{ v: 0, l: 'Linear' }, { v: 1, l: 'Log' }]} />
              <Switch checked={shared} onChange={setShared}>Same scale for both plots</Switch>
              {view === 'surface' && <Switch checked={linked} onChange={(next) => { setLinked(next); setCamera(undefined) }}>Rotate together</Switch>}
            </div>
            {view === 'surface' && <div className="flex flex-wrap gap-2">{([['Rotate left', -0.3, 1], ['Rotate right', 0.3, 1], ['Zoom in', 0, 0.85], ['Zoom out', 0, 1.18]] as const).map(([text, rotation, zoom]) => <Btn key={text} onClick={() => turn(rotation, zoom)}>{text}</Btn>)}</div>}
            <div className="flex flex-wrap gap-x-8 gap-y-3">{([['Alpha', first.alpha_values], ['Beta', first.beta_values]] as const).map(([name, values], index) => <label key={name} className="flex items-center gap-2.5 text-sm text-tx2">{name}
              <select aria-label={name + ' coordinate'} className="field text-tx" value={point[index]} onChange={(event) => setPoint(index === 0 ? [Number(event.target.value), point[1]] : [point[0], Number(event.target.value)])}>{values.map((value, i) => <option key={value} value={i}>{value}</option>)}</select></label>)}</div>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Exact loss values"><table className="w-full min-w-[520px] max-w-[46rem] text-sm" aria-label="Loss at the selected point"><thead><tr className="text-left text-tx2">{['Network', 'Loss here', 'Loss at center', 'Difference'].map((text, i) => <th key={text} scope="col" className={'py-2 font-normal' + (i ? ' text-right' : '')}>{text}</th>)}</tr></thead>
              <tbody>{grids.map((data) => { const value = lossAt(data, point[0], point[1]); return <tr key={data.model} className="border-t border-line [&>td]:py-2 [&>td]:text-right"><th scope="row" className="text-left font-medium" style={{ color: MODELS[data.model].ink }}>{MODELS[data.model].name}</th>
                <td>{value.toPrecision(8)}</td><td>{data.center_loss.toPrecision(8)}</td><td>{(value - data.center_loss).toPrecision(6)}</td></tr> })}</tbody></table></div>
          </div>
        </Disclosure>
        <Disclosure title="How the surfaces were measured">
          <div className="prose-text space-y-3"><Formula>L(α, β) = L(θ* + α d + β e)</Formula>
            <p>θ* holds the weights at epoch {first.checkpoint_epoch}, and d and e are random directions. Each filter in a direction is rescaled to the size of the matching trained filter, so networks with different weight scales can be compared. Batch normalization statistics stay fixed.</p>
            <p>A slice that looks like a bowl does not prove that the full loss function is convex.</p></div>
        </Disclosure>
      </Details>
    </>}
  </div>
}
