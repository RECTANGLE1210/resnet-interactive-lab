import type { ReactNode } from 'react'
import { magnitude, rgb } from '../components/charts/Heatmap'
import { ResidualPlayground } from '../components/network/ResidualBlock'

// Every preview is a drawing. The measured figures live on the experiment pages.
function DegradationArt() {
  return <g strokeWidth="2.5" fill="none">
    <path d="M24 150H300" stroke="var(--color-edge)" strokeWidth="1" />
    <path d="M24 26C60 96 84 100 120 108S170 112 182 128S250 136 300 138" stroke="var(--color-plain)" strokeDasharray="6 5" />
    <path d="M24 16C50 34 70 50 108 62S168 66 182 92S250 100 300 102" stroke="var(--color-plain)" />
    <path d="M296 106V134" stroke="var(--color-tx)" strokeWidth="1.2" /><path d="M291 111L296 105L301 111M291 129L296 135L301 129" stroke="var(--color-tx)" strokeWidth="1.2" />
    <g fontSize="13" stroke="none" fill="var(--color-tx2)"><text x="120" y="50">deeper</text><text x="62" y="126">shallower</text></g>
  </g>
}

function GradientArt() {
  return <g>{[0, 1].map((row) => Array.from({ length: 11 }, (_, i) => {
    const level = row ? 0.82 - i * 0.035 : 0.06 + (i / 10) ** 1.6 * 0.5
    const x = 24 + i * 26
    return <g key={row + '-' + i}><rect x={x} y={row ? 112 : 36} width="20" height="30" rx="2" fill={rgb(magnitude(level))} stroke={row ? 'var(--color-res)' : 'var(--color-plain)'} />
      {row === 1 && i > 0 && <path d={`M${x - 3} 112C${x - 3} 92 ${x + 23} 92 ${x + 23} 112`} fill="none" stroke="var(--color-res)" strokeWidth="1.6" />}</g>
  }))}<path d="M298 80H34M42 75L33 80L42 85" fill="none" stroke="var(--color-tx)" strokeWidth="1.3" /></g>
}

const TERRAIN = (() => {
  const n = 18
  const height = (u: number, v: number) => 0.9 * (u * u + v * v) + 0.22 * Math.sin(3.4 * u + 1) * Math.cos(3.1 * v) * (u * u + v * v)
  const project = (i: number, j: number) => {
    const [u, v] = [i / n * 2 - 1, j / n * 2 - 1]
    return (162 + (u - v) * 76).toFixed(1) + ' ' + (128 + (u + v) * 22 - height(u, v) * 44).toFixed(1)
  }
  const line = (at: (k: number) => string) => Array.from({ length: n + 1 }, (_, k) => (k ? 'L' : 'M') + at(k)).join('')
  return Array.from({ length: n + 1 }, (_, i) => line((k) => project(i, k)) + line((k) => project(k, i))).join('')
})()

function LandscapeArt() {
  return <g fill="none"><path d={TERRAIN} stroke="#3c7d68" strokeWidth="0.9" /><circle cx="162" cy="128" r="5" fill="var(--color-tx)" stroke="white" strokeWidth="1.5" /></g>
}

function FeatureArt() {
  const tile = (x: number, y: number, seed: number, size: number) => Array.from({ length: 25 }, (_, i) => {
    const [cx, cy] = [i % 5, Math.floor(i / 5)]
    const t = 0.5 + 0.5 * Math.sin(seed * 1.7 + cx * (0.7 + seed % 3 * 0.4) + cy * (1.3 - seed % 2 * 0.6))
    return <rect key={i} x={x + cx * size} y={y + cy * size} width={size + 0.3} height={size + 0.3} fill={rgb(magnitude(t * t))} />
  })
  return <g><g stroke="var(--color-edge)" strokeWidth="1">{[0, 1, 2].flatMap((a) => [<path key={'i' + a} d={`M76 88L112 ${38 + a * 50}`} />, ...[0, 1, 2].map((b) => <path key={a + '-' + b} d={`M148 ${38 + a * 50}L190 ${38 + b * 50}`} />), <path key={'o' + a} d={`M226 ${38 + a * 50}L262 88`} />])}</g>
    <rect x="24" y="62" width="52" height="52" fill="#c9b79b" /><path d="M24 100H76V114H24Z" fill="#7f9b5e" /><path d="M36 104V82L44 74L50 82H66V104H60V94H44V104Z" fill="#5c4632" />
    {[0, 1, 2].map((row) => <g key={row}>{tile(113, 20 + row * 50, row + 1, 7)}{tile(191, 20 + row * 50, row + 5, 7)}</g>)}
    <text x="266" y="93" fontSize="15" fill="var(--color-tx)">“dog”</text></g>
}

const experiments: [string, string, string, () => ReactNode][] = [
  ['lab1', 'Degradation', 'Can adding layers make a network worse at learning its own training data?', DegradationArt],
  ['lab2', 'Gradient Flow', 'How much of the learning signal gets back to the first layers?', GradientArt],
  ['lab3', 'Loss Landscape', 'What does the terrain look like around a trained network?', LandscapeArt],
  ['lab4', 'Feature Learning', 'What happens to a prediction when you switch off one channel?', FeatureArt],
]

export default function Overview() {
  return <>
    <section className="grid items-end gap-x-16 gap-y-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <h1 className="text-[2.75rem] leading-[1.04] sm:text-[3.75rem]">Why do residual networks work?</h1>
      <div>
        <p className="text-lg leading-relaxed text-tx2">A simple shortcut changes how deep neural networks learn. Explore the evidence through four interactive experiments.</p>
        <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1"><a href="#lab1" className="inline-flex min-h-10 items-center rounded-[5px] bg-tx px-5 text-sm font-medium text-white hover:bg-[#3a414c]">Start with degradation</a></p>
      </div>
    </section>
    <section aria-label="Interactive residual block" className="mt-10 sm:mt-12"><ResidualPlayground /></section>
    <section className="mt-20 sm:mt-24">
      <h2 className="text-[1.875rem]">Four experiments</h2>
      <p className="prose-text mt-1">Open them in any order. Each one stands on its own.</p>
      <div className="mt-6 grid gap-x-16 lg:grid-cols-2">{experiments.map(([id, title, question, Art], index) =>
        <a key={id} href={'#' + id} className="group grid items-center max-sm:[&>svg]:max-w-[15rem] sm:grid-cols-[minmax(7rem,15rem)_minmax(0,1fr)] gap-5 border-t border-line py-7 sm:gap-7">
          <svg viewBox="0 0 324 172" className="w-full" aria-hidden="true"><Art /></svg>
          <span>
            <span className="text-sm text-tx3">Experiment {index + 1}</span>
            <span className="block font-serif text-2xl leading-tight group-hover:text-res-dark">{title}</span>
            <span className="mt-1.5 block leading-snug text-tx2">{question}</span>
          </span>
        </a>)}</div>
      <p className="border-t border-line pt-4 text-sm text-tx3">The small pictures are drawings. The experiments show recorded measurements.</p>
    </section>
    <section className="mt-16 max-w-[44rem]">
      <h2 className="text-2xl">Where the evidence comes from</h2>
      <p className="prose-text mt-2">Four image classifiers were trained once each on CIFAR-10, a set of small photos in ten classes: a plain and a residual network with 20 layers, and the same pair with 56. Everything the experiments show was recorded from those runs. <a href="#method">How it was measured</a></p>
    </section>
  </>
}
