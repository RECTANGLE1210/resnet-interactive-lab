import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { modelOf, MODELS, type Depth, type ModelId } from '../lib/data/modelIds'
import { readHash, type PageId } from './navigation'

interface AppState {
  page: PageId
  model: ModelId
  depth: Depth
  epoch: number
  selectedLayerId: string | null
  selectedImageId: string
}
const INITIAL = { model: 'ResNet56', depth: 56, epoch: 182, selectedLayerId: null, selectedImageId: '' } as const
const Context = createContext<{
  s: AppState
  set: (update: Partial<AppState>) => void
  go: (page: PageId) => void
  reset: () => void
  revision: number
} | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [s, update] = useState<AppState>(() => ({ ...INITIAL, page: readHash(location.hash) }))
  const [revision, advance] = useState(0)
  const set = useCallback((patch: Partial<AppState>) => update((old) => {
    const model = patch.model ?? (patch.depth ? modelOf(MODELS[old.model].skip, patch.depth) : old.model)
    return { ...old, ...patch, model, depth: MODELS[model].depth }
  }), [])
  const go = useCallback((page: PageId) => {
    if (location.hash !== '#' + page) location.hash = page
    set({ page })
    window.scrollTo(0, 0)
  }, [set])
  useEffect(() => {
    const sync = () => {
      set({ page: readHash(location.hash) })
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [set])
  const reset = () => {
    set(INITIAL)
    advance((old) => old + 1)
  }
  return <Context.Provider value={{ s, set, go, reset, revision }}>{children}</Context.Provider>
}

export function useApp() {
  const value = useContext(Context)
  if (!value) throw new Error('AppProvider is missing.')
  return value
}
