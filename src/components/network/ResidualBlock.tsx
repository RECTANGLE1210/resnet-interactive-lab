import { useId, useState } from 'react'
import { Btn } from '../controls/Controls'

const main = 'M 45 81 H 355'
const shortcut = 'M 45 81 Q 65 22 94 22 H 261 Q 285 22 301 81'

export function ResidualDiagram({ skip, pulse = 0 }: { skip: boolean; pulse?: number }) {
  const id = useId()
  const color = skip ? 'var(--color-r56)' : 'var(--color-p56)'
  return <svg viewBox="0 0 400 114" className="w-full" role="img" aria-label={skip ? 'Residual block with an addition node and shortcut' : 'Plain block with one path through F of x'}>
    <defs><marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill={color} /></marker></defs>
    <path d={main} stroke={color} strokeWidth="2" fill="none" markerEnd={'url(#' + id + ')'} />
    {skip && <><path d={shortcut} fill="none" stroke={color} strokeWidth="2" strokeDasharray="5 4" /><text x="182" y="15" fill={color} textAnchor="middle" fontSize="12">Shortcut</text></>}
    <rect x="120" y="60" width="104" height="42" rx="7" fill="white" stroke={color} />
    <text x="172" y="86" fill="#0f172a" textAnchor="middle" fontSize="17">F(x)</text>
    <text x="26" y="86" fill="#475569" fontSize="16">x</text><text x="369" y="86" fill="#475569" fontSize="16">y</text>
    {skip && <><circle cx="301" cy="81" r="13" fill="white" stroke={color} /><text x="301" y="87" fill={color} textAnchor="middle" fontSize="18">+</text></>}
    {pulse > 0 && <g key={pulse} className="motion-reduce:hidden">
      <circle r="4" fill={color}><animateMotion dur="1.2s" path={main} repeatCount="1" /></circle>
      {skip && <circle r="4" fill={color}><animateMotion dur="1s" path={shortcut} repeatCount="1" /></circle>}
    </g>}
  </svg>
}

export function InteractiveResidualBlock() {
  const [shortcut, setShortcut] = useState(true)
  const [pulse, play] = useState(0)
  const [played, setPlayed] = useState(false)
  return <div className="rounded-xl border border-line bg-surf p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="flex min-h-10 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={shortcut} onChange={(event) => { setShortcut(event.target.checked); play(0) }} /> Show shortcut connection</label>
      <div className="flex flex-wrap gap-2">
        <Btn onClick={() => { setPlayed(true); play((old) => old + 1) }}>Play signal flow</Btn>
        {played && <Btn onClick={() => play((old) => old + 1)}>Replay</Btn>}
      </div>
    </div>
    <div className="mx-auto max-w-xl"><ResidualDiagram skip={shortcut} pulse={pulse} /></div>
    <p className="text-center font-mono text-lg">{shortcut ? 'y = F(x) + x' : 'y = F(x)'}</p>
    <p className="mt-2 text-sm text-tx2">Conceptual illustration for matching dimensions. Real blocks can adapt the shortcut when shapes change.</p>
  </div>
}
