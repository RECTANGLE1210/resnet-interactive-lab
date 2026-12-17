import { useId, useState } from 'react'
import { useWidth } from '../../hooks/useWidth'
import { Btn, Switch } from '../controls/Controls'

type Box = [x: number, y: number, width: number, height: number]
type Signal = (t: number) => number

// Invented signals for a conceptual drawing. They carry no experimental values.
const input: Signal = (t) => 0.52 * Math.sin(2 * Math.PI * t + 0.4) + 0.24 * Math.sin(4.6 * Math.PI * t)
const learned: Signal = (t) => 0.42 * Math.sin(6.4 * Math.PI * t + 1.1) * Math.sin(Math.PI * t)

const wave = (signal: Signal, [x, y, width, height]: Box) => Array.from({ length: 81 }, (_, i) =>
  (i ? 'L' : 'M') + (x + width * i / 80).toFixed(1) + ' ' + (y + height / 2 - signal(i / 80) * height * 0.46).toFixed(1)).join('')

const LAYOUTS = {
  wide: {
    size: [1080, 356], input: [16, 184, 176, 104], box: [338, 160, 316, 152], inner: [368, 200, 256, 100], output: [888, 184, 176, 104],
    enter: 'M192 236H338', leave: 'M654 236H876', shortcut: 'M252 236V84Q252 52 284 52H726Q758 52 758 84V214', plus: [758, 236], junction: [252, 236],
  },
  tall: {
    size: [360, 500], input: [70, 28, 190, 84], box: [40, 170, 230, 118], inner: [60, 202, 190, 80], output: [70, 408, 190, 84],
    enter: 'M165 112V170', leave: 'M165 288V398', shortcut: 'M165 140H296Q324 140 324 168V312Q324 342 296 342H186', plus: [165, 342], junction: [165, 140],
  },
} satisfies Record<string, { size: [number, number]; input: Box; box: Box; inner: Box; output: Box; enter: string; leave: string; shortcut: string; plus: [number, number]; junction: [number, number] }>

function Scope({ box, label, children }: { box: Box; label: string; children: React.ReactNode }) {
  const [x, y, width, height] = box
  return <g>
    <text x={x} y={y - 10} fontSize="16" fill="var(--color-tx)">{label}</text>
    <rect x={x} y={y} width={width} height={height} fill="var(--color-surf)" stroke="var(--color-edge)" />
    <line x1={x} x2={x + width} y1={y + height / 2} y2={y + height / 2} stroke="var(--color-line)" />
    {children}
  </g>
}

/** The equation made tangible: switch the shortcut and shrink F(x) to see what reaches the next block. */
export function ResidualPlayground() {
  const [ref, width] = useWidth(900)
  const [shortcut, setShortcut] = useState(true)
  const [strength, setStrength] = useState(70)
  const [pulse, setPulse] = useState(0)
  const arrow = useId()
  const g = LAYOUTS[width < 760 ? 'tall' : 'wide']
  const tall = width < 760
  const f: Signal = (t) => learned(t) * strength / 100
  const output: Signal = (t) => f(t) + (shortcut ? input(t) : 0)
  const color = shortcut ? 'var(--color-res)' : 'var(--color-plain)'
  const message = strength === 0
    ? (shortcut ? 'The layers add nothing, and the input still arrives intact. Doing nothing is easy for a residual block.' : 'The layers output nothing, so the input is lost. A plain block has to learn to copy it.')
    : shortcut ? 'The output is the input plus a correction. The layers only have to learn what to change.'
      : 'The output is whatever the layers produce. They have to rebuild everything the next block needs.'
  const control = <Switch checked={shortcut} onChange={(value) => { setShortcut(value); setPulse(0) }}>Shortcut connection</Switch>
  return <figure>
    <div ref={ref} className="relative">
      {tall && <div className="mb-2">{control}</div>}
      <svg viewBox={'0 0 ' + g.size.join(' ')} className={'mx-auto block w-full' + (tall ? ' max-w-[25rem]' : '')} role="img"
        aria-label={shortcut ? 'A residual block. The input x passes through two layers as F of x and also travels around them. The two are added to give y.' : 'A plain block. The input x passes only through two layers, so y equals F of x.'}>
        <defs><marker id={arrow} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0.5L10 5L0 9.5Z" fill="var(--color-tx)" /></marker></defs>
        <path d={g.shortcut} fill="none" stroke={shortcut ? 'var(--color-res)' : 'var(--color-edge)'} strokeWidth={shortcut ? 3 : 1.5} strokeDasharray={shortcut ? undefined : '3 6'} className="transition-[stroke] duration-200" />
        <g fill="none" stroke="var(--color-tx)" strokeWidth="2"><path d={g.enter} /><path d={g.leave} markerEnd={'url(#' + arrow + ')'} /></g>
        <circle cx={g.junction[0]} cy={g.junction[1]} r="4.5" fill={shortcut ? 'var(--color-res)' : 'var(--color-edge)'} />
        <Scope box={g.input} label="Input x"><path d={wave(input, g.input)} fill="none" stroke="var(--color-tx)" strokeWidth="2" /></Scope>
        <rect x={g.box[0]} y={g.box[1]} width={g.box[2]} height={g.box[3]} rx="4" fill="var(--color-surf)" stroke="var(--color-tx)" strokeWidth="1.5" />
        <text x={g.box[0] + 16} y={g.box[1] + 26} fontSize="16" fill="var(--color-tx)">Two layers compute F(x)</text>
        <line x1={g.inner[0]} x2={g.inner[0] + g.inner[2]} y1={g.inner[1] + g.inner[3] / 2} y2={g.inner[1] + g.inner[3] / 2} stroke="var(--color-line)" />
        <path d={wave(f, g.inner)} fill="none" stroke="var(--color-tx)" strokeWidth="2" />
        {shortcut && <g><circle cx={g.plus[0]} cy={g.plus[1]} r="19" fill="var(--color-surf)" stroke="var(--color-res)" strokeWidth="2.5" /><path d={`M${g.plus[0] - 8} ${g.plus[1]}h16m-8 -8v16`} stroke="var(--color-res)" strokeWidth="2.5" /></g>}
        <Scope box={g.output} label="Output y">
          {shortcut && <path d={wave(input, g.output)} fill="none" stroke="var(--color-tx3)" strokeWidth="1.2" strokeDasharray="3 4" />}
          <path d={wave(output, g.output)} fill="none" stroke={color} strokeWidth="2.5" />
        </Scope>
        {pulse > 0 && <g key={pulse} className="motion-reduce:hidden">
          <circle r="7" fill="var(--color-tx)"><animateMotion dur="1.5s" path={tall ? 'M165 112V398' : 'M192 236H876'} fill="freeze" /><animate attributeName="opacity" values="1;1;0" keyTimes="0;.94;1" dur="1.5s" fill="freeze" /></circle>
          {shortcut && <circle r="7" fill="var(--color-res)"><animateMotion dur="1.2s" path={g.shortcut} fill="freeze" /><animate attributeName="opacity" values="1;1;0" keyTimes="0;.94;1" dur="1.2s" fill="freeze" /></circle>}
        </g>}
      </svg>
      {!tall && <div className="absolute left-[46.8%] top-[14.6%] -translate-x-1/2 -translate-y-1/2 bg-bg px-4">{control}</div>}
    </div>
    <div className="mt-5 grid items-center gap-x-10 gap-y-4 border-t border-line pt-5 sm:grid-cols-[auto_minmax(0,1fr)]">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <label className="flex items-center gap-3 text-sm font-medium">Size of F(x)
          <input type="range" min="0" max="100" step="5" value={strength} aria-valuetext={strength + '%'} onChange={(event) => setStrength(Number(event.target.value))} className="w-36" />
        </label>
        <Btn onClick={() => setPulse(pulse + 1)}>Send a signal</Btn>
      </div>
      <p aria-live="polite" className="min-h-[3.2rem] text-[1.0625rem] leading-relaxed text-tx2">
        <span className="mr-3 whitespace-nowrap font-serif text-xl italic text-tx">{shortcut ? 'y = F(x) + x' : 'y = F(x)'}</span>{message}</p>
    </div>
    <figcaption className="mt-2 text-sm text-tx3">A conceptual drawing with invented signals. It does not change or retrain the recorded networks.</figcaption>
  </figure>
}

/** Where a gradient can travel on its way back through one block. */
export function BackwardBlock() {
  const [shortcut, setShortcut] = useState(true)
  const [pulse, setPulse] = useState(0)
  const arrow = useId()
  const main = 'M472 150H88'
  const around = 'M408 150V66Q408 44 386 44H154Q132 44 132 66V150'
  return <figure className="min-w-0">
    <svg viewBox="0 6 540 182" className="block w-full max-w-[26rem]" role="img" aria-label={shortcut ? 'The gradient arrives at the output y and returns to x along two routes: back through the layers and directly along the shortcut.' : 'The gradient arrives at the output y and can return to x only back through the layers.'}>
      <defs>{['tx', 'res'].map((name) => <marker key={name} id={arrow + name} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill={'var(--color-' + name + ')'} /></marker>)}</defs>
      <path d={around} fill="none" stroke={shortcut ? 'var(--color-res)' : 'var(--color-edge)'} strokeWidth={shortcut ? 4 : 1.5} strokeDasharray={shortcut ? undefined : '3 6'} />
      <path d={main} fill="none" stroke="var(--color-tx)" strokeWidth="2" markerEnd={'url(#' + arrow + 'tx)'} />
      {shortcut && <path d="M290 44H262" stroke="var(--color-res)" strokeWidth="4" markerEnd={'url(#' + arrow + 'res)'} />}
      <rect x="188" y="116" width="164" height="68" rx="4" fill="var(--color-surf)" stroke="var(--color-tx)" strokeWidth="1.5" />
      <text x="270" y="146" textAnchor="middle" fontSize="18">Two layers</text>
      <text x="270" y="169" textAnchor="middle" fontSize="15" fill="var(--color-tx2)">multiplied by J</text>
      {shortcut && <><text x="270" y="27" textAnchor="middle" fontSize="16" fill="var(--color-res-dark)">passed back unchanged</text>
        <circle cx="408" cy="150" r="15" fill="var(--color-surf)" stroke="var(--color-res)" strokeWidth="2.5" /><path d="M401 150h14m-7 -7v14" stroke="var(--color-res)" strokeWidth="2.5" /></>}
      <g fontFamily="var(--font-serif)" fontStyle="italic" fontSize="26"><text x="60" y="158" textAnchor="middle">x</text><text x="494" y="158" textAnchor="middle">y</text></g>
      {pulse > 0 && <g key={pulse} className="motion-reduce:hidden">
        <circle r="7" fill="var(--color-tx)"><animateMotion dur="1.3s" path={main} fill="freeze" /><animate attributeName="opacity" values="1;1;0" keyTimes="0;.94;1" dur="1.3s" fill="freeze" /></circle>
        {shortcut && <circle r="7" fill="var(--color-res)"><animateMotion dur="1.1s" path={around} fill="freeze" /><animate attributeName="opacity" values="1;1;0" keyTimes="0;.94;1" dur="1.1s" fill="freeze" /></circle>}
      </g>}
    </svg>
    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
      <Switch checked={shortcut} onChange={(value) => { setShortcut(value); setPulse(0) }}>Shortcut</Switch>
      <Btn onClick={() => setPulse(pulse + 1)}>Send a gradient back</Btn>
      <span className="font-serif text-lg italic">dy/dx = J{shortcut && ' + I'}</span>
    </div>
    <figcaption className="mt-2 text-sm text-tx3">Conceptual drawing. J is the derivative of the two layers.</figcaption>
  </figure>
}
