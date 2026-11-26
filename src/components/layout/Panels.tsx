import { useState, type ReactNode } from 'react'

export const cn = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(' ')

export function Panel({ title, children, right, className, note }: { title?: ReactNode; children: ReactNode; right?: ReactNode; className?: string; note?: string }) {
  return (
    <section className={cn('min-w-0 rounded-lg border border-line bg-surf p-4', className)}>
      {(title || right) && (
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[17px] font-semibold">{title}</h3>
          <div className="flex min-w-0 flex-wrap items-center gap-2">{right}</div>
        </header>
      )}
      {children}
      {note && <p className="mt-3 text-xs text-tx3">{note}</p>}
    </section>
  )
}

export function SectionTitle({ k, children, sub }: { k: string; children: ReactNode; sub?: string }) {
  return (
    <div className="mb-3 mt-10">
      <div className="font-mono text-xs tracking-wider text-tx3">SECTION {k}</div>
      <h2 className="text-2xl font-semibold">{children}</h2>
      {sub && <p className="mt-1 max-w-3xl text-sm text-tx2">{sub}</p>}
    </div>
  )
}

export function PageHead({ lab, title, sub }: { lab?: string; title: string; sub: string }) {
  return (
    <div className="mb-5">
      {lab && <div className="font-mono text-xs tracking-wider text-skip">{lab}</div>}
      <h1 className="text-4xl font-bold tracking-tight max-sm:text-3xl">{title}</h1>
      <p className="mt-2 max-w-3xl text-base text-tx2">{sub}</p>
    </div>
  )
}
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-line bg-surf px-3 py-2">{children}</div>
}
export function Disclosure({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  const [o, setO] = useState(!!open)
  return (
    <div className="rounded-lg border border-line bg-surf">
      <button aria-expanded={o} onClick={() => setO(!o)} className="flex w-full items-center justify-between px-4 py-3 text-left text-[15px] font-semibold">
        {title}<span className="font-mono text-tx3">{o ? '−' : '+'}</span>
      </button>
      {o && <div className="border-t border-line px-4 py-3 text-sm leading-relaxed text-tx2">{children}</div>}
    </div>
  )
}

export function Formula({ children, caption }: { children: ReactNode; caption?: string }) {
  return (
    <div className="rounded-md border border-line bg-bg px-4 py-3 text-center">
      <div className="font-mono text-lg text-tx">{children}</div>
      {caption && <div className="mt-1 text-xs text-tx3">{caption}</div>}
    </div>
  )
}

export function Insight({ children, tone = 'skip' }: { children: ReactNode; tone?: 'skip' | 'warn' }) {
  return <div className={cn('rounded-lg border-l-4 bg-surf2 p-4 text-sm leading-relaxed text-tx2', tone === 'skip' ? 'border-skip' : 'border-warn')}>{children}</div>
}

export function Tensor({ s }: { s: [number, number, number] | number[] }) {
  return <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-xs text-tx2">{s.join(' × ')}</span>
}

export function Stat({ k, v, sub, color }: { k: string; v: ReactNode; sub?: string; color?: string }) {
  return (
    <div>
      <div className="text-xs text-tx3">{k}</div>
      <div className="font-mono text-xl" style={{ color }}>{v}</div>
      {sub && <div className="text-xs text-tx3">{sub}</div>}
    </div>
  )
}

export function Empty({ kind = 'nodata', text }: { kind?: 'loading' | 'error' | 'nodata'; text?: string }) {
  const m = { loading: 'Loading data…', error: 'Could not load data file.', nodata: 'No data for this selection.' }
  return <div role={kind === 'error' ? 'alert' : 'status'} className={cn('flex min-h-28 p-3 text-center break-words items-center justify-center rounded-md border border-dashed border-line text-sm text-tx3', kind === 'loading' && 'animate-pulse', kind === 'error' && 'text-neg')}>{text ?? m[kind]}</div>
}
