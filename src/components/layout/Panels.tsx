import { useId, useState, type ReactNode } from 'react'

export const cn = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(' ')

/** Title block of an experiment. `aside` holds a small figure beside the introduction. */
export function Opening({ number, title, children, aside }: { number?: number; title: string; children: ReactNode; aside?: ReactNode }) {
  return <header className={cn('mb-8', aside ? 'grid items-center gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]' : 'max-w-[46rem]')}>
    <div>
      {number && <p className="mb-1 text-sm text-tx3">Experiment {number}</p>}
      <h1 className="text-[2.125rem] leading-[1.12] sm:text-[2.75rem]">{title}</h1>
      <div className="prose-text mt-3 space-y-3">{children}</div>
    </div>
    {aside}
  </header>
}

export function Section({ title, children, intro }: { title: string; children: ReactNode; intro?: ReactNode }) {
  const id = useId()
  return <section aria-labelledby={id} className="mt-16 sm:mt-20">
    <h2 id={id} className="text-[1.625rem] leading-tight sm:text-[1.875rem]">{title}</h2>
    {intro && <div className="prose-text mt-2 space-y-3">{intro}</div>}
    <div className="mt-6">{children}</div>
  </section>
}

/** A figure on the visualization surface with its caption outside the frame. */
export function Figure({ children, caption, className, bare }: { children: ReactNode; caption?: ReactNode; className?: string; bare?: boolean }) {
  return <figure className="min-w-0">
    <div className={cn(!bare && 'border-y border-line bg-surf px-3 py-4 max-sm:-mx-4 sm:rounded-md sm:border sm:px-6 sm:py-5', className)}>{children}</div>
    {caption && <figcaption className="mt-3 max-w-[52rem] text-pretty text-sm leading-relaxed text-tx3">{caption}</figcaption>}
  </figure>
}

export function Disclosure({ title, children, open, hint }: { title: string; children: ReactNode; open?: boolean; hint?: string }) {
  const [shown, setShown] = useState(Boolean(open))
  const id = useId()
  return <div className="border-t border-line last:border-b">
    <button type="button" aria-expanded={shown} aria-controls={shown ? id : undefined} onClick={() => setShown(!shown)}
      className="flex min-h-13 w-full items-center gap-3 py-2.5 text-left hover:text-res-dark">
      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" className={cn('shrink-0 transition-transform duration-150', shown && 'rotate-90')}><path d="M3 1L7 5L3 9" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
      <span><span className="font-medium">{title}</span>{hint && <span className="ml-2 text-sm text-tx3 max-sm:ml-0 max-sm:block">{hint}</span>}</span>
    </button>
    {shown && <div id={id} className="pb-8 pt-2">{children}</div>}
  </div>
}

/** Groups research detail below the main explanation. */
export function Details({ children }: { children: ReactNode }) {
  return <section aria-label="More detail" className="mt-16 sm:mt-20"><h2 className="mb-4 text-[1.625rem]">In more detail</h2>{children}</section>
}

export function Formula({ children, caption }: { children: ReactNode; caption?: string }) {
  return <div className="my-4">
    <div className="font-serif text-2xl italic">{children}</div>
    {caption && <div className="mt-1 text-sm text-tx3">{caption}</div>}
  </div>
}

export const shapeText = (shape: readonly number[]) => shape.join(' × ')

export function Empty({ kind = 'nodata', text, height }: { kind?: 'loading' | 'error' | 'nodata'; text?: string; height?: number }) {
  const messages = { loading: 'Loading measurements…', error: 'Could not load this data file.', nodata: 'Nothing was recorded for this selection.' }
  return <div role={kind === 'error' ? 'alert' : 'status'} style={{ minHeight: height }}
    className={cn('flex min-h-28 items-center justify-center break-words rounded-md bg-surf2 p-4 text-center text-sm text-tx2', kind === 'error' && 'text-neg')}>{text ?? messages[kind]}</div>
}
