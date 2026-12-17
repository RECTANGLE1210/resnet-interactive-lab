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
  const { page, go } = useApp()
  const [menu, setMenu] = useState(false)
  const returnPage = useRef<PageId>('overview')

  if (page === 'presentation') {
    return <ErrorBoundary><Suspense fallback={<Empty kind="loading" />}><Presentation exit={() => go(returnPage.current)} /></Suspense></ErrorBoundary>
  }
  returnPage.current = page

  const Page = pages[page]
  const index = NAV.findIndex(([id]) => id === page)
  const [prev, next] = [NAV[index - 1], NAV[index + 1]]
  return <>
    <a href="#content" onClick={(event) => { event.preventDefault(); document.getElementById('content')?.focus() }}
      className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:bg-surf focus:p-3">Skip to content</a>
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-[1264px] flex-wrap items-center justify-between gap-x-8 px-4 sm:px-8 lg:flex-nowrap">
        <a href="#overview" className="flex min-h-14 shrink-0 items-center gap-2.5 font-serif text-lg font-semibold">
          <svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true" fill="none" strokeWidth="2"><path d="M2 15H22" stroke="var(--color-plain)" /><path d="M5 15C5 2 19 2 19 15" stroke="var(--color-res)" /><circle cx="19" cy="15" r="3" fill="var(--color-bg)" stroke="var(--color-res)" /></svg>
          ResNet Lab
        </a>
        <button type="button" className="min-h-11 px-2 text-sm font-medium lg:hidden" aria-expanded={menu} aria-controls="primary-links" onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        <nav id="primary-links" aria-label="Primary" className={cn('w-full gap-x-6 max-lg:pb-3 lg:flex lg:w-auto lg:items-center', !menu && 'max-lg:hidden')}>
          {NAV.map(([id, label]) => <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined} onClick={() => setMenu(false)}
            className={cn('flex items-center text-sm text-tx2 hover:text-tx aria-[current=page]:font-medium aria-[current=page]:text-tx max-lg:min-h-11 max-lg:border-t max-lg:border-line lg:h-14 lg:border-b-2 lg:border-transparent lg:pt-0.5 lg:aria-[current=page]:border-tx',
              id === 'presentation' && 'text-tx3 lg:ml-4')}>{label}</a>)}
        </nav>
      </div>
    </header>
    <main id="content" tabIndex={-1} className="mx-auto max-w-[1264px] px-4 pb-16 pt-8 sm:px-8 sm:pt-9">
      <ErrorBoundary key={page}>
        <Suspense fallback={<Empty kind="loading" height={480} />}><Page /></Suspense>
      </ErrorBoundary>
      {page.startsWith('lab') && <nav aria-label="Adjacent experiments" className="mt-20 flex flex-wrap justify-between gap-4 border-t border-line pt-5">
        <a className="group py-1" href={'#' + prev[0]}><span className="block text-sm text-tx3">Previous</span><span className="font-serif text-xl group-hover:text-res-dark">{prev[1]}</span></a>
        <a className="group py-1 text-right" href={'#' + next[0]}><span className="block text-sm text-tx3">Next</span><span className="font-serif text-xl group-hover:text-res-dark">{next[1]}</span></a>
      </nav>}
    </main>
  </>
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>
}
