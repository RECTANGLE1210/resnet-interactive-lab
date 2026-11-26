import { lazy, Suspense, useRef, useState } from 'react'
import { Btn } from '../components/controls/Controls'
import { ErrorBoundary } from '../components/layout/ErrorBoundary'
import { cn, Empty } from '../components/layout/Panels'
import { useResource } from '../hooks/useResource'
import { repository } from '../lib/data/loader'
import { MODELS } from '../lib/data/modelIds'
import { AppProvider, useApp } from './AppProvider'
import { NAV, readHash, type PageId } from './navigation'

const pages = {
  overview: lazy(() => import('../pages/Overview')),
  lab1: lazy(() => import('../pages/DegradationLab')),
  lab2: lazy(() => import('../pages/GradientLab')),
  lab3: lazy(() => import('../pages/LandscapeLab')),
  lab4: lazy(() => import('../pages/FeatureLab')),
  method: lazy(() => import('../pages/Methodology')),
}

const Presentation = lazy(() => import('../pages/Presentation'))

function Shell() {
  const { s, go, reset, revision } = useApp()
  const [collapsed, setCollapsed] = useState(false)
  const [help, setHelp] = useState(false)
  const [notice, setNotice] = useState('')
  const [manifest] = useResource('manifest', repository.getManifest)
  const returnPage = useRef<PageId>('overview')
  const title = NAV.find(([id]) => id === s.page)?.[1]

  const navigate = (page: PageId) => {
    if (page === 'presentation' && s.page !== 'presentation') returnPage.current = s.page
    go(page)
  }
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
      setNotice('')
    } catch {
      setNotice('Fullscreen is unavailable in this browser.')
    }
  }
  if (s.page === 'presentation') return <ErrorBoundary><Suspense fallback={<Empty kind="loading" />}><Presentation exit={() => navigate(returnPage.current)} /></Suspense></ErrorBoundary>
  const Page = pages[s.page]
  return <>
    <nav aria-label="Primary" className={cn('fixed inset-y-0 left-0 z-30 flex flex-col border-r border-line bg-surf transition-[width] duration-200 max-md:hidden', collapsed ? 'w-16' : 'w-64')}>
      <button onClick={() => navigate('overview')} aria-label="ResNet Interactive Lab overview" className="flex items-center gap-2 px-4 py-5 text-left"><svg width="28" height="28" viewBox="0 0 28 28" className="shrink-0" aria-hidden="true"><rect x="3" y="12" width="6" height="6" fill="#67e8f9" /><rect x="19" y="12" width="6" height="6" fill="#0891b2" /><path d="M6 12 C6 2 22 2 22 12" stroke="#a78bfa" fill="none" strokeWidth="2" /></svg>{!collapsed && <span className="text-[15px] font-semibold leading-tight">ResNet<br />Interactive Lab</span>}</button>
      <div className="flex-1 space-y-1 px-2">
        {NAV.map(([id, label, icon]) => <button key={id} onClick={() => navigate(id)} aria-current={s.page === id ? 'page' : undefined} aria-label={label} title={label} className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm', s.page === id ? 'bg-surf2 text-tx' : 'text-tx2 hover:bg-surf2')}><span className="w-4 text-center font-mono text-skip" aria-hidden="true">{icon}</span>{!collapsed && label}</button>)}
      </div>
      {!collapsed && manifest.status === 'ready' && <div className="m-3 rounded-md border border-line bg-bg p-3 font-mono text-xs leading-5 text-tx2"><div className="text-tx">CIFAR-10</div>{manifest.value.models.length} trained architectures<br />{manifest.value.training.epochs_target} epochs per model</div>}
      <button onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="border-t border-line py-3 text-xs text-tx3 hover:text-tx">{collapsed ? '»' : '« Collapse'}</button>
    </nav>
    <div className={collapsed ? 'min-w-0 md:pl-16' : 'min-w-0 md:pl-64'}>
      <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-line bg-bg/90 px-5 py-2.5 backdrop-blur max-sm:px-3">
        <select aria-label="Navigate" value={s.page} onChange={(e) => navigate(readHash('#' + e.target.value))} className="rounded border border-line bg-surf px-2 py-1 text-sm md:hidden">{NAV.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        <div className="text-sm text-tx3 max-md:hidden">Lab <span className="mx-1">/</span> <span className="text-tx">{title}</span></div>
        {s.page.startsWith('lab') && <span className="rounded border border-line px-2 py-0.5 font-mono text-xs" style={{ color: MODELS[s.model].color }}>{MODELS[s.model].name}</span>}
        <div className="flex flex-wrap items-center gap-2 md:ml-auto">
          <Btn onClick={() => setHelp(!help)}>Help</Btn>
          <Btn onClick={reset}>Reset experiment</Btn>
          <Btn onClick={() => void fullscreen()}>Fullscreen</Btn>
        </div>
      </header>
      {help && <div className="border-b border-line bg-surf2 px-5 py-3 text-sm text-tx2">Hover or select a chart position to inspect its measured value. Loss landscapes and image features come from the final checkpoint.</div>}
      {notice && <p role="status" className="px-5 py-2 text-sm text-warn">{notice}</p>}
      <main className="page-in mx-auto max-w-[1360px] px-6 py-6 max-sm:px-3">
        <ErrorBoundary key={s.page + revision}>
          <Suspense fallback={<Empty kind="loading" />}><Page /></Suspense>
        </ErrorBoundary>
      </main>
    </div>
  </>
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>
}
