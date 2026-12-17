import { useEffect, useRef, useState } from 'react'
import type { Camera, Data, Layout, PlotlyHTMLElement, PlotMouseEvent, PlotRelayoutEvent } from 'plotly.js'
import { Btn } from '../../components/controls/Controls'
import { Empty } from '../../components/layout/Panels'

type Plotly = typeof import('plotly.js-dist-min')
const getPlotly = () => import('plotly.js-dist-min').then((module) => {
  const imported = module as Plotly & { default?: Plotly }
  return imported.default ?? imported
})

export function PlotlyFigure({ data, layout, title, onPoint, onCamera, syncCamera, onFallback, height }: {
  data: Data[]; layout: Partial<Layout>; title: string; onPoint?: (alpha: number, beta: number) => void;
  onCamera?: (camera: Camera) => void; syncCamera?: Camera; onFallback?: () => void; height: number;
}) {
  const element = useRef<HTMLDivElement>(null)
  const graph = useRef<PlotlyHTMLElement | null>(null)
  const library = useRef<Plotly | null>(null)
  const lastCamera = useRef('')
  const callback = useRef({ onPoint, onCamera, onFallback })
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  callback.current = { onPoint, onCamera, onFallback }

  useEffect(() => {
    const node = element.current
    if (!node) return
    let active = true
    void getPlotly().then(async (plotly) => {
      if (!active) return
      library.current = plotly
      const handle = await plotly.react(node, data, layout, { responsive: true, displaylogo: false, displayModeBar: false, scrollZoom: true })
      if (!active) return
      graph.current = handle
      handle.removeAllListeners('plotly_click')
      handle.on('plotly_click', (event: PlotMouseEvent) => {
        const point = event.points[0]
        if (point && typeof point.x === 'number' && typeof point.y === 'number') callback.current.onPoint?.(point.x, point.y)
      })
      handle.removeAllListeners('plotly_relayout')
      handle.on('plotly_relayout', (update: PlotRelayoutEvent) => {
        const camera = (update as PlotRelayoutEvent & { 'scene.camera'?: Camera })['scene.camera']
        if (!camera) return
        const key = JSON.stringify(camera)
        if (key === lastCamera.current) return
        lastCamera.current = key
        callback.current.onCamera?.(camera)
      })
      setReady(true)
      setError('')
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Plot rendering failed.')
    })
    return () => { active = false }
  }, [data, layout])

  useEffect(() => {
    const node = element.current
    if (!node) return
    const resize = new ResizeObserver(() => {
      if (graph.current && library.current) void Promise.resolve().then(() => { if (graph.current) library.current?.Plots.resize(graph.current) }).catch(() => undefined)
    })
    const fallback = () => callback.current.onFallback?.()
    node.addEventListener('webglcontextlost', fallback, true)
    resize.observe(node)
    return () => {
      resize.disconnect()
      node.removeEventListener('webglcontextlost', fallback, true)
      if (library.current) library.current.purge(node)
      graph.current = null
    }
  }, [])

  useEffect(() => {
    const key = JSON.stringify(syncCamera)
    if (!syncCamera || !graph.current || !library.current || key === lastCamera.current) return
    lastCamera.current = key
    void library.current.relayout(graph.current, { 'scene.camera': syncCamera } as Partial<Layout> & Record<'scene.camera', Camera>).catch(() => undefined)
  }, [syncCamera, ready])

  return <div className="relative min-w-0" style={{ minHeight: height }}>
    {!ready && !error && <p role="status" className="absolute inset-x-0 top-1/2 text-center text-sm text-tx3">Drawing the surface…</p>}
    {error && <div className="space-y-2"><Empty kind="error" text={error} />{onFallback && <Btn onClick={onFallback}>Show the contour map</Btn>}</div>}
    <div className="min-w-0 overflow-hidden" ref={element} aria-label={title} role="group" />
  </div>
}
