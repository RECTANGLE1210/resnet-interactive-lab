import { useMemo } from 'react'
import type { Camera, Data, Layout } from 'plotly.js'
import { MODELS } from '../../lib/data/modelIds'
import type { LossLandscape } from '../../types/experiments'
import { PlotlyFigure } from './PlotlyFigure'

export const DEFAULT_CAMERA: Camera = { eye: { x: 1.42, y: 1.42, z: 1 }, up: { x: 0, y: 0, z: 1 }, center: { x: 0, y: 0, z: -0.14 } }
export type GridPoint = [alphaIndex: number, betaIndex: number]

const note = { showarrow: true, arrowhead: 0, arrowwidth: 1.2, arrowcolor: '#20242B', ax: 0, ay: -44, bgcolor: 'rgba(255,255,255,0.92)', borderpad: 4, font: { size: 12, color: '#20242B' } }
const axisFont = { size: 12, color: '#68717D' }

export function LandscapePlot({ data, view, z, point, limits, height, camera, onPoint, onCamera, onFallback }: {
  data: LossLandscape; view: 'surface' | 'contour'; z: (number | null)[][]; point: GridPoint; limits: [number, number]; height: number;
  camera?: Camera; onPoint: (alpha: number, beta: number) => void; onCamera: (camera: Camera) => void; onFallback: () => void;
}) {
  const [low, high] = limits
  const [column, row] = point
  const [alpha, beta] = [data.alpha_values[column], data.beta_values[row]]
  const name = MODELS[data.model].name
  const center = z[data.beta_values.indexOf(0)]?.[data.alpha_values.indexOf(0)]
  const here = z[row]?.[column]
  const marks = useMemo(() => [
    { x: 0, y: 0, z: center, text: 'Trained network', color: '#FFFFFF', symbol: 'circle' },
    ...(alpha === 0 && beta === 0 ? [] : [{ x: alpha, y: beta, z: here, text: 'Selected point', color: '#FF8FA3', symbol: 'diamond' }]),
  ].flatMap((mark) => mark.z == null ? [] : [{ ...mark, z: mark.z }]), [center, here, alpha, beta])
  const layout = useMemo<Partial<Layout>>(() => ({
    height, margin: view === 'surface' ? { l: 0, r: 0, t: 0, b: 0 } : { l: 52, r: 12, t: 8, b: 46 }, font: { family: 'Inter, sans-serif', ...axisFont },
    paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', uirevision: data.model, showlegend: false, hoverlabel: { bgcolor: '#20242B', font: { color: '#fff', size: 13 } },
    xaxis: { title: { text: 'Direction 1 (α)' }, zeroline: false, constrain: 'domain', tickvals: [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75], fixedrange: true },
    yaxis: { title: { text: 'Direction 2 (β)' }, zeroline: false, scaleanchor: 'x', constrain: 'domain', tickvals: [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75], fixedrange: true },
    ...(view === 'contour' ? { annotations: marks.map(({ x, y, text }) => ({ x, y, text, ...note })) } : { scene: {
      annotations: marks.map(({ x, y, z: level, text }) => ({ x, y, z: level, text, ...note })),
      camera: DEFAULT_CAMERA, aspectmode: 'manual', aspectratio: { x: 1.1, y: 1.1, z: 0.75 }, dragmode: 'turntable',
      xaxis: { title: { text: 'α' }, gridcolor: '#E1E4E8', zeroline: false, showspikes: false, tickvals: [-0.5, 0, 0.5], tickfont: axisFont },
      yaxis: { title: { text: 'β' }, gridcolor: '#E1E4E8', zeroline: false, showspikes: false, tickvals: [-0.5, 0, 0.5], tickfont: axisFont },
      zaxis: { title: { text: '' }, range: [low, high], gridcolor: '#E1E4E8', zeroline: false, showspikes: false, nticks: 5, tickfont: axisFont },
    } }),
  }), [data.model, height, view, low, high, marks])
  const traces = useMemo(() => {
    const shared = { x: data.alpha_values, y: data.beta_values, z, customdata: data.loss_grid, colorscale: 'Viridis', showscale: false, hovertemplate: 'α %{x:.3f}, β %{y:.3f}<br>Loss %{customdata:.4g}<extra></extra>' }
    // Lift the markers slightly so the surface does not hide them.
    const lift = (high - low) * 0.012
    const marker = { color: marks.map((mark) => mark.color), symbol: marks.map((mark) => mark.symbol), line: { color: '#20242B', width: view === 'surface' ? 3 : 2 } }
    return (view === 'surface' ? [
      { ...shared, type: 'surface', cmin: low, cmax: high, lighting: { ambient: 0.78, diffuse: 0.5, specular: 0.05, roughness: 0.9 }, contours: { z: { show: true, start: low, end: high, size: (high - low) / 14, color: 'rgba(255,255,255,0.35)', width: 1 } } },
      { type: 'scatter3d', mode: 'markers', x: marks.map((mark) => mark.x), y: marks.map((mark) => mark.y), z: marks.map((mark) => mark.z + lift), marker: { ...marker, size: 7 }, hoverinfo: 'skip' },
    ] : [
      { ...shared, type: 'contour', zmin: low, zmax: high, contours: { coloring: 'heatmap', start: low, end: high, size: (high - low) / 18 }, line: { color: 'rgba(255,255,255,0.55)', width: 0.8 } },
      { type: 'scatter', mode: 'markers', x: marks.map((mark) => mark.x), y: marks.map((mark) => mark.y), marker: { ...marker, size: 12 }, hoverinfo: 'skip' },
    ]) as unknown as Data[]
  }, [view, data, z, low, high, marks])
  return <PlotlyFigure key={view} data={traces} layout={layout} title={name + ' loss ' + view} height={height} onPoint={onPoint} onCamera={onCamera} syncCamera={camera} onFallback={view === 'surface' ? onFallback : undefined} />
}
