import { useMemo, useRef, useState } from 'react'
import type { Camera, Data, Layout } from 'plotly.js'
import { useApp } from '../app/AppProvider'
import { Btn, ModelSelect, Seg } from '../components/controls/Controls'
import { Disclosure, Formula, Insight, PageHead, Panel, SectionTitle, Stat, Toolbar } from '../components/layout/Panels'
import { LineChart } from '../components/charts/LineChart'
import { DataState } from '../components/scientific/DataState'
import { PlotlyFigure } from '../features/landscape/PlotlyFigure'
import { useResource } from '../hooks/useResource'
import { centerOf, lossAt, lossSlice, nearestCoordinateIndex, scaledValue } from '../lib/data/adapters/experiment'
import { repository } from '../lib/data/loader'
import { MODELS, modelOf, type ModelId } from '../lib/data/modelIds'
import type { LossLandscape } from '../types/experiments'

type View = 'surface' | 'contour' | 'slice'
type Side = 0 | 1
type GridSelection = [number, number]
const formats = (value: number) => value.toPrecision(8)
const colormap = 'Viridis'
const defaultCamera: Camera = { eye: { x: 1.45, y: 1.45, z: 0.85 }, up: { x: 0, y: 0, z: 1 }, center: { x: 0, y: 0, z: 0 } }

function supportsWebGL() {
  try { return Boolean(document.createElement('canvas').getContext('webgl')) }
  catch { return false }
}

export default function LandscapeLab() {
  return <>
    <PageHead lab="LAB 03 — LOSS LANDSCAPE" title="The Geometry of Learning" sub="Explore filter-normalized two-dimensional slices of loss around the final trained checkpoints." />
    <LandscapeExplorer />
  </>
}

export function LandscapeExplorer() {
  const { s, set } = useApp()
  const [left, setLeft] = useState<ModelId>(() => modelOf(false, s.depth))
  const [right, setRight] = useState<ModelId>(() => modelOf(true, s.depth))
  const [resource, retry] = useResource(left + '/' + right, () => Promise.all([
    repository.getLandscape(left), repository.getLandscape(right),
  ]))
  return <>
    <Toolbar>
      <Seg label="Depth" value={s.depth} onChange={(depth) => {
        set({ depth }); setLeft(modelOf(false, depth)); setRight(modelOf(true, depth))
      }} options={[{ v: 20, l: '20' }, { v: 56, l: '56' }]} />
      <div className="min-w-0"><span className="text-xs text-tx3">Left panel</span><ModelSelect value={left} onChange={setLeft} /></div>
      <div className="min-w-0"><span className="text-xs text-tx3">Right panel</span><ModelSelect value={right} onChange={setRight} /></div>
    </Toolbar>
    <DataState resource={resource} retry={retry}>{(grids) => <LandscapeWorkspace key={left + '/' + right} grids={grids} />}</DataState>
  </>
}

function LandscapeWorkspace({ grids }: { grids: LossLandscape[] }) {
  const [webgl] = useState(supportsWebGL)
  const [view, setView] = useState<View>(() => webgl && !matchMedia('(max-width: 767px)').matches ? 'surface' : 'contour')
  const [selection, setSelection] = useState<GridSelection>(() => centerOf(grids[0]))
  const [sliceAxis, setSliceAxis] = useState<'alpha' | 'beta'>('alpha')
  const [log, setLog] = useState(false)
  const [shareColor, setShareColor] = useState(true)
  const [shareZ, setShareZ] = useState(true)
  const [linked, setLinked] = useState(true)
  const [gridLines, setGridLines] = useState(true)
  const [camera, setCamera] = useState<{ side: Side | null; value: Camera }>()
  const [revision, resetCamera] = useState(0)
  const [message, setMessage] = useState('')
  const first = grids[0]
  const [alpha, beta] = [first.alpha_values[selection[0]], first.beta_values[selection[1]]]
  const choose = (x: number, y: number) => {
    if (Number.isFinite(x) && Number.isFinite(y)) {
      setSelection([nearestCoordinateIndex(first.alpha_values, x), nearestCoordinateIndex(first.beta_values, y)])
    }
  }
  const cameraChanged = (side: Side, value: Camera) => { if (linked) setCamera({ side, value }) }
  const reset = () => { setSelection(centerOf(first)); setCamera(undefined); resetCamera((old) => old + 1); setMessage('') }
  const fallback = () => { setView('contour'); setMessage('WebGL became unavailable. The same measured grid is shown in 2D.') }
  const transformed = useMemo(() => grids.map(({ loss_grid }) => loss_grid.map((row) => row.map((value) => scaledValue(value, log)))), [grids, log])
  const bounds = useMemo(() => transformed.map((grid): [number, number] => {
    const values = grid.flat().filter((v): v is number => v !== null)
    return values.length ? [Math.min(...values), Math.max(...values)] : [0, 1]
  }), [transformed])
  const sharedBounds: [number, number] = [Math.min(bounds[0][0], bounds[1][0]), Math.max(bounds[0][1], bounds[1][1])]
  const label = log ? 'log₁₀(loss)' : 'Cross-entropy loss'
  return <>
    <Toolbar>
      <Seg label="View" value={view} onChange={setView} options={[...(webgl ? [{ v: 'surface', l: '3D Surface' } as const] : []), { v: 'contour', l: '2D Contour' }, { v: 'slice', l: '1D Slice' }]} />
      <Seg label="Scale" value={log ? 1 : 0} onChange={(value) => setLog(Boolean(value))} options={[{ v: 0, l: 'Linear' }, { v: 1, l: 'Log loss' }]} />
      <label className="flex gap-1 text-sm"><input type="checkbox" checked={shareColor} onChange={(event) => setShareColor(event.target.checked)} /> Shared color scale</label>
      {view === 'surface' && <>
        <label className="flex gap-1 text-sm"><input type="checkbox" checked={shareZ} onChange={(event) => setShareZ(event.target.checked)} /> Shared Z scale</label>
        <label className="flex gap-1 text-sm"><input type="checkbox" checked={linked} onChange={(event) => { setLinked(event.target.checked); setCamera(undefined) }} /> Synchronize camera</label>
        <label className="flex gap-1 text-sm"><input type="checkbox" checked={gridLines} onChange={(event) => setGridLines(event.target.checked)} /> Grid lines</label>
        <Btn onClick={() => { setCamera({ side: null, value: defaultCamera }); resetCamera((old) => old + 1) }}>Reset camera</Btn>
      </>}
      <Btn onClick={reset}>Reset selection</Btn>
    </Toolbar>
    {(!webgl || message) && <p role="status" className="mb-2 text-sm text-warn">{message || 'WebGL is unavailable. The 2D views use the same measured grid.'}</p>}
    {(!shareColor || (!shareZ && view === 'surface')) && <Insight tone="warn">Independent scales change the visual comparison between the panels. Compare values in the point inspector.</Insight>}
    {log && <p className="text-sm text-tx2">Axes use log₁₀-transformed loss. Tooltips and inspectors show the original measured loss. Nonpositive values are omitted on the log scale.</p>}
    <SectionTitle k="A" sub="Each model uses its own perturbation directions. Shared coordinates identify relative positions in the two local slices.">Dual surface workspace</SectionTitle>
    {view === 'slice' ? <Panel title="Measured 1D slice" right={<Seg label="Varying axis" value={sliceAxis} onChange={setSliceAxis} options={[{ v: 'alpha', l: 'α · fixed β' }, { v: 'beta', l: 'β · fixed α' }]} />}>
      <LineChart series={grids.map((data) => ({
        id: data.model, ...MODELS[data.model],
        ...lossSlice(data, sliceAxis, data.alpha_values.indexOf(alpha), data.beta_values.indexOf(beta)),
      }))} x0={first.alpha_values[0]} x1={first.alpha_values.at(-1)} xLabel={sliceAxis === 'alpha' ? 'α' : 'β'} yLabel={label} log={log}
        cursor={sliceAxis === 'alpha' ? alpha : beta} onCursor={(x) => sliceAxis === 'alpha' ? choose(x, beta) : choose(alpha, x)}
        summary="Measured one-dimensional loss slice" />
    </Panel> : <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {grids.map((data, i) => <LandscapePanel key={i + '-' + revision} data={data} view={view} z={transformed[i]} coordinate={[alpha, beta]}
        colorLimits={shareColor ? sharedBounds : bounds[i]} zLimits={shareZ ? sharedBounds : bounds[i]} gridLines={gridLines} label={label}
        onPoint={choose} onCamera={(value) => cameraChanged(i as Side, value)}
        camera={linked && camera?.side !== i ? camera?.value : undefined} onFallback={fallback} />)}
    </div>}

    <SectionTitle k="B" sub="Select a recorded α and β using the controls or click a plot point.">Point inspector</SectionTitle>
    <Panel right={<Btn onClick={() => setSelection(centerOf(first))}>Select center (0, 0)</Btn>}>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">{([['Alpha', first.alpha_values], ['Beta', first.beta_values]] as const).map(([name, coords], index) => <label key={name} className="flex flex-wrap items-center gap-2 font-mono text-sm">{name} <select aria-label={name + ' coordinate'} value={selection[index]} className="rounded border border-line bg-bg p-2"
        onChange={(event) => setSelection(index === 0 ? [Number(event.target.value), selection[1]] : [selection[0], Number(event.target.value)])}>{coords.map((value, j) => <option key={value} value={j}>{value}</option>)}</select></label>)}</div>
      <div className="grid gap-3 md:grid-cols-2">{grids.map((data, index) => {
        const value = lossAt(data, data.alpha_values.indexOf(alpha), data.beta_values.indexOf(beta))
        return <div key={index} className="rounded-md bg-bg p-3">
          <div className="mb-2 font-medium" style={{ color: MODELS[data.model].color }}>{MODELS[data.model].name} · {data.grid_size} × {data.grid_size}</div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Stat k="Measured loss" v={value === undefined ? 'Unavailable' : formats(value)} />
            <Stat k="Center loss" v={formats(data.center_loss)} /><Stat k="Change vs. center" v={value === undefined ? 'Unavailable' : formats(value - data.center_loss)} />
          </div>
          <p className="mt-2 text-xs text-tx2">α {alpha} · β {beta} · checkpoint {data.checkpoint_epoch} · {data.evaluated_samples.toLocaleString()} samples · {data.normalization}</p>
        </div>
      })}</div>
    </Panel>
    <SectionTitle k="C">Scientific explanation</SectionTitle>
    <Disclosure title="Local filter-normalized parameter perturbations" open><Formula>L(α,β) = L(θ* + αd + βe)</Formula>
      <p className="mt-3">Every point evaluates the fixed training subset with frozen BatchNorm. Filter normalization scales the perturbation directions to the reference filters. The local two-dimensional slices cover the recorded coordinate range around each model’s final checkpoint.</p>
      <p className="mt-2">The export reports a nonfinite-loss clipping threshold of {first.clipped_nonfinite_to}. The plots use the stored grid values.</p>
    </Disclosure>
  </>
}

function LandscapePanel({ data, view, z, coordinate, colorLimits, zLimits, gridLines, label, camera, onPoint, onCamera, onFallback }: {
  data: LossLandscape; view: 'surface' | 'contour'; z: (number | null)[][]; coordinate: GridSelection;
  colorLimits: [number, number]; zLimits: [number, number]; gridLines: boolean; label: string; camera?: Camera;
  onPoint: (alpha: number, beta: number) => void; onCamera: (camera: Camera) => void; onFallback: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null)
  const [notice, setNotice] = useState('')
  const [alpha, beta] = coordinate
  const colorLow = colorLimits[0]
  const colorHigh = colorLimits[1]
  const zLow = zLimits[0]
  const zHigh = zLimits[1]
  const layout = useMemo<Partial<Layout>>(() => ({
    height: 375, margin: { l: 45, r: 30, t: 12, b: 44 }, font: { color: '#e2e8f0' },
    paper_bgcolor: '#151e30', plot_bgcolor: '#151e30', uirevision: data.model,
    xaxis: { title: { text: 'α' }, gridcolor: '#263247', zeroline: false },
    yaxis: { title: { text: 'β' }, gridcolor: '#263247', zeroline: false },
    scene: {
      camera: defaultCamera,
      xaxis: { title: { text: 'α' }, showgrid: gridLines },
      yaxis: { title: { text: 'β' }, showgrid: gridLines },
      zaxis: { title: { text: label }, range: [zLow, zHigh], showgrid: gridLines },
    },
    shapes: view === 'contour' ? [{ type: 'line', x0: alpha, x1: alpha, y0: 0, y1: 1, yref: 'paper', line: { color: '#f1f5f9', width: 1 } },
      { type: 'line', x0: 0, x1: 1, y0: beta, y1: beta, xref: 'paper', line: { color: '#f1f5f9', width: 1 } }] : [],
  }), [data.model, gridLines, label, zLow, zHigh, view, alpha, beta])
  const traces = useMemo(() => [{
    type: view, x: data.alpha_values, y: data.beta_values, z, customdata: data.loss_grid,
    colorscale: colormap, cmin: colorLow, cmax: colorHigh, zmin: colorLow, zmax: colorHigh,
    colorbar: { thickness: 12, title: { text: label } }, hovertemplate: 'α %{x}<br>β %{y}<br>Measured loss %{customdata:.8g}<extra></extra>',
  }] as unknown as Data[], [view, data, z, colorLow, colorHigh, label])
  const full = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await panel.current?.requestFullscreen()
      setNotice('')
    } catch { setNotice('Fullscreen is unavailable in this browser.') }
  }
  return <div ref={panel} className="min-w-0 bg-surf">
    <Panel title={<span style={{ color: MODELS[data.model].color }}>{MODELS[data.model].name} · {data.grid_size} × {data.grid_size}</span>}
      right={<Btn onClick={() => void full()}>Fullscreen plot</Btn>}>
      {notice && <p role="status" className="text-xs text-warn">{notice}</p>}
      <PlotlyFigure key={view} data={traces} layout={layout} title={MODELS[data.model].name + ' loss ' + view} onPoint={onPoint}
        onCamera={onCamera} syncCamera={camera} onFallback={view === 'surface' ? onFallback : undefined} />
    </Panel>
  </div>
}
