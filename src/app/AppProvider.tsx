import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Depth } from '../lib/data/modelIds'
import { NAV, readHash, type PageId } from './navigation'

/**
 * Only the route and the plain-versus-residual depth are shared between pages.
 * Epochs, layers, images and interventions belong to the figure that shows them.
 */
interface App { page: PageId; depth: Depth; setDepth: (depth: Depth) => void; go: (page: PageId) => void }
const Context = createContext<App | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<PageId>(() => readHash(location.hash))
  const [depth, setDepth] = useState<Depth>(56)
  const go = useCallback((next: PageId) => {
    if (location.hash !== '#' + next) location.hash = next
    setPage(next)
    window.scrollTo(0, 0)
  }, [])
  useEffect(() => {
    const sync = () => { setPage(readHash(location.hash)); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => {
    document.title = (page === 'overview' ? '' : NAV.find(([id]) => id === page)![1] + ' · ') + 'ResNet Interactive Lab'
  }, [page])
  return <Context.Provider value={{ page, depth, setDepth, go }}>{children}</Context.Provider>
}

export function useApp() {
  const value = useContext(Context)
  if (!value) throw new Error('AppProvider is missing.')
  return value
}
