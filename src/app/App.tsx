import { lazy, Suspense, useRef, useState } from 'react'
import { ErrorBoundary } from '../components/layout/ErrorBoundary'
import { cn, Empty } from '../components/layout/Panels'
import { AppProvider, useApp } from './AppProvider'
import { NAV, type PageId } from './navigation'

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
  const { s, go, revision } = useApp()
  const [menu, setMenu] = useState(false)
  const returnPage = useRef<PageId>('overview')
  const navigate = (page: PageId) => {
    if (page === 'presentation') returnPage.current = s.page
    setMenu(false)
    go(page)
  }

  if (s.page === 'presentation') {
    return <ErrorBoundary><Suspense fallback={<Empty kind="loading" />}><Presentation exit={() => go(returnPage.current)} /></Suspense></ErrorBoundary>
  }

  const Page = pages[s.page]
  const index = NAV.findIndex(([id]) => id === s.page)
  const [prev, next] = [NAV[index - 1], NAV[index + 1]]
  return <>
    <a href="#content" onClick={(event) => { event.preventDefault(); document.getElementById('content')?.focus() }}
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-surf focus:p-3">Skip to content</a>
    <header className="border-b border-line bg-surf">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-6 px-4 py-3 lg:flex-nowrap lg:px-8">
        <a href="#overview" className="flex min-h-11 shrink-0 items-center gap-2 font-bold tracking-tight">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M4 17V13Q4 4 13 4Q22 4 22 13V17M4 17H22" stroke="currentColor" className="text-r56" fill="none" strokeWidth="2"/><circle cx="4" cy="17" r="3" fill="var(--color-p56)"/><circle cx="22" cy="17" r="3" fill="var(--color-r56)"/></svg>
          ResNet Lab
        </a>
        <button className="min-h-11 rounded-md border border-line px-3 text-sm lg:hidden" aria-expanded={menu} aria-controls="primary-links" onClick={() => setMenu(!menu)}>Menu</button>
        <nav id="primary-links" aria-label="Primary" className={cn('w-full flex-wrap items-center gap-x-5 lg:flex lg:w-auto', menu ? 'flex' : 'hidden')}>
          {NAV.filter(([id]) => id !== 'presentation').map(([id, label]) => <a key={id} href={'#' + id} aria-current={s.page === id ? 'page' : undefined}
            onClick={() => setMenu(false)} className="flex min-h-11 items-center border-b-2 border-transparent text-sm font-medium text-tx2 hover:text-r56 aria-[current=page]:border-r56 aria-[current=page]:text-r56">{label}</a>)}
          <button onClick={() => navigate('presentation')} className="min-h-11 rounded-md border border-line px-3 text-sm font-medium hover:bg-surf2 lg:hidden">Presentation Mode</button>
        </nav>
        <button onClick={() => navigate('presentation')} className="hidden min-h-10 shrink-0 rounded-md border border-line px-3 text-sm font-medium hover:bg-surf2 lg:block">Presentation Mode</button>
      </div>
    </header>
    <main id="content" tabIndex={-1} className="mx-auto max-w-[1280px] px-4 py-8 md:py-12 lg:px-8">
      <ErrorBoundary key={s.page + revision}>
        <Suspense fallback={<Empty kind="loading" />}><Page /></Suspense>
      </ErrorBoundary>
      {s.page.startsWith('lab') && <nav aria-label="Adjacent experiments" className="mt-14 flex flex-wrap justify-between gap-4 border-t border-line pt-5 text-sm font-semibold text-r56">
        <a className="py-2 hover:underline" href={'#' + prev[0]}>Previous · {prev[1]}</a>
        <a className="py-2 hover:underline" href={'#' + next[0]}>Next · {next[1]}</a>
      </nav>}
    </main>
  </>
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>
}
