import { InteractiveResidualBlock, ResidualDiagram } from '../components/network/ResidualBlock'

const experiments = [
  ['lab1', 'Degradation', 'Does a deeper network always perform better?', 'M5 12L25 27L50 33L74 34L96 35', 'M5 12L25 25L50 36L74 43L96 45'],
  ['lab2', 'Gradient Flow', 'How does learning reach the earlier layers?', 'M5 39L20 38L31 36L43 30L59 28L79 19L96 12', 'M5 24L23 21L45 25L67 18L83 16L96 12'],
  ['lab3', 'Loss Landscape', 'How does ResNet change the optimization problem?', 'M5 15Q25 18 45 40Q53 46 64 34Q80 16 96 10', 'M5 7Q35 6 49 38Q62 55 76 28L96 8'],
  ['lab4', 'Feature Learning', 'What does a neural network learn to see?', '', ''],
] as const

export default function Overview() {
  return <>
    <section className="mx-auto max-w-[760px] pb-8 text-center sm:pt-3">
      <p className="mb-3 text-sm font-semibold text-r56">An interactive guide to deep learning</p>
      <h1 className="text-4xl font-bold leading-[1.12] tracking-tight sm:text-[50px]">Why do residual networks work?</h1>
      <p className="mx-auto mt-4 max-w-xl text-lg text-tx2">Explore how a simple shortcut connection changes the way deep neural networks learn, optimize, and recognize images.</p>
      <a href="#lab1" className="mt-6 inline-flex min-h-11 items-center rounded-md bg-r56 px-5 text-sm font-semibold text-white hover:bg-r20">Start exploring</a>
    </section>
    <div className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-2">
      <figure className="rounded-xl border border-line bg-plain-surface p-4">
        <figcaption className="font-semibold text-p56">Plain Network</figcaption>
        <ResidualDiagram skip={false} />
      </figure>
      <figure className="rounded-xl border border-line bg-resnet-surface p-4">
        <figcaption className="font-semibold text-r56">Residual Network</figcaption>
        <ResidualDiagram skip />
      </figure>
    </div>
    <section className="mx-auto mt-14 max-w-5xl border-t border-line pt-8">
      <h2 className="mb-2 text-2xl font-semibold">A simple connection changes how networks learn</h2>
      <p className="mb-4 max-w-2xl text-tx2">The shortcut carries the input around a group of layers. Turn the connection off and on to see where the two paths meet.</p>
      <InteractiveResidualBlock />
    </section>
    <section className="mx-auto mt-14 max-w-5xl border-t border-line pt-8">
      <h2 className="mb-5 text-2xl font-semibold">Explore four experiments</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{experiments.map(([id, title, question, plain, res], index) =>
        <a href={'#' + id} key={id} className="group rounded-lg border border-line bg-surf p-4 hover:border-r20">
          <svg viewBox="0 0 100 52" className="mb-3 h-16 w-full rounded bg-bg" role="img" aria-label={title + ' conceptual illustration'}>
            {plain ? <><path d={plain} fill="none" stroke="var(--color-p56)" strokeWidth="2" /><path d={res} fill="none" stroke="var(--color-r56)" strokeDasharray="4 3" strokeWidth="2" /></>
            : <>{[0, 1, 2].map((tile) => <g key={tile}><rect x={9 + tile * 30} y="12" width="22" height="26" rx="3" fill="#dbeafe" /><path d={'M' + (12 + tile * 30) + ' 27q8-14 16 0q-7 10-16 0'} fill="#2563eb" opacity={0.35 + tile * 0.25} /></g>)}</>}
          </svg>
          <div className="text-sm font-semibold text-r56">0{index + 1} · {title}</div>
          <p className="mt-1 font-medium leading-snug">{question}</p>
          <span className="mt-3 block text-sm text-r56 group-hover:underline">Open experiment</span>
        </a>)}</div>
      <p className="mt-2 text-xs text-tx3">Concept previews are illustrations.</p>
    </section>
    <footer className="mx-auto mt-12 max-w-5xl border-t border-line pt-6 text-sm text-tx2">
      <p>The experiments use recorded training runs for four CNNs on CIFAR-10, a collection of small images from ten classes. The lab displays precomputed measurements.</p>
      <a href="#method" className="mt-2 inline-block font-medium text-r56 underline">Dataset and methodology</a>
    </footer>
  </>
}
