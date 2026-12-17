import { useWidth } from '../../hooks/useWidth'
import { dataUrl } from '../../lib/data/loader'
import type { DemoImage, FeatureFile } from '../../types/experiments'
import { cn } from '../../components/layout/Panels'
import { EncodedHeatmap } from './EncodedHeatmap'
import { STAGES, STAGE_TITLES, layerTitle, type Stage } from './selection'

const SHOWN = 4
type Activation = FeatureFile['activation_layers'][number]

/** The recorded channels drawn in a column. The selected one is always among them. */
export function visibleChannels(activation: Activation, selected: number | null) {
  const top = activation.channels.slice(0, SHOWN)
  const chosen = activation.channels.find((item) => item.channel === selected)
  return chosen && !top.includes(chosen) ? [...top.slice(0, SHOWN - 1), chosen] : top
}

/** Image, four groups of real feature maps and the way to the prediction, drawn as one network. */
export function NetworkFlow({ image, activations, stage, channel, off, choose }: {
  image: DemoImage; activations: Record<Stage, Activation>; stage: Stage; channel: number | null; off: boolean; choose: (stage: Stage, channel: number | null) => void;
}) {
  const [ref, width] = useWidth(800)
  const narrow = width < 560
  const inputSize = narrow ? 50 : Math.min(112, Math.round(width * 0.13))
  const size = narrow ? Math.floor((width - inputSize - 4 * 14) / 4) : 64
  const exit = narrow ? 0 : 1
  const space = (width - inputSize - 4 * size) / (4 + exit)
  const top = 46
  const pitch = size + 9
  const height = top + SHOWN * pitch + 30
  const middle = top + (SHOWN * pitch - 9) / 2
  const columnX = (index: number) => inputSize + space + index * (size + space)
  const columns = STAGES.map((id) => ({ id, channels: visibleChannels(activations[id], id === stage ? channel : null) }))
  const curve = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0}C${x0 + (x1 - x0) * 0.5} ${y0} ${x0 + (x1 - x0) * 0.5} ${y1} ${x1} ${y1}`
  const center = (row: number) => top + row * pitch + size / 2
  const links = columns.flatMap(({ id, channels }, index) => {
    const x = columnX(index)
    const targets = index < 3 ? columns[index + 1].channels.map((_, row) => ({ x: columnX(index + 1), y: center(row) })) : exit ? [{ x: width, y: middle }] : []
    const incoming = index === 0 ? channels.map((item, row) => ({ d: curve(inputSize, middle, x, center(row)), active: id === stage && item.channel === channel, cut: false })) : []
    return [...incoming, ...channels.flatMap((item, row) => targets.map((target) => {
      const active = id === stage && item.channel === channel
      return { d: curve(x + size, center(row), target.x, target.y), active, cut: active && off }
    }))]
  })
  return <div ref={ref}>
    <div className="relative" style={{ height }} role="group" aria-label="Network from image to prediction">
      <svg width={width} height={height} className="absolute inset-0" aria-hidden="true" fill="none">
        {links.filter((link) => !link.active).map(({ d }, index) => <path key={index} d={d} stroke="var(--color-line)" />)}
        {links.filter((link) => link.active).map(({ d, cut }, index) => <path key={index} d={d} stroke={cut ? 'var(--color-neg)' : 'var(--color-tx2)'} strokeWidth="1.4" strokeDasharray={cut ? '2 6' : undefined} />)}
      </svg>
      <img src={dataUrl(image.image_path)} alt={'Original CIFAR-10 ' + image.label} className="pixelated absolute" style={{ left: 0, top: middle - inputSize / 2, width: inputSize, height: inputSize }} />
      <p className="absolute text-sm text-tx2" style={{ left: 0, top: middle + inputSize / 2 + 5 }}>{narrow ? 'Image' : 'Input image'}</p>
      {columns.map(({ id, channels }, index) => {
        const activation = activations[id]
        const active = id === stage
        return <div key={id}>
          <button type="button" aria-pressed={active} onClick={() => choose(id, null)} className={cn('absolute flex flex-col items-center justify-center rounded-[4px] text-center leading-tight hover:bg-surf2', active && 'font-medium')}
            style={{ left: columnX(index) - Math.min(space / 2, 24), width: size + Math.min(space, 48), top: 0, height: 42 }}>
            <span className={narrow ? 'text-[13px]' : 'text-[15px]'}>{STAGE_TITLES[id]}</span>
            <span className="text-xs font-normal text-tx3">{activation.shape[1]} × {activation.shape[2]}</span>
          </button>
          {channels.map((item, row) => {
            const selected = active && item.channel === channel
            const disabled = off && active && selected
            return <button key={item.channel} type="button" aria-pressed={selected} aria-label={STAGE_TITLES[id] + ', channel ' + item.channel + (disabled ? ', switched off' : '')} onClick={() => choose(id, item.channel)}
              className={cn('absolute bg-surf transition-shadow duration-150', selected ? 'z-10 shadow-[0_0_0_3px_var(--color-tx)]' : active ? 'shadow-[0_0_0_1px_var(--color-tx3)] hover:shadow-[0_0_0_2px_var(--color-tx)]' : 'shadow-[0_0_0_1px_var(--color-edge)] hover:shadow-[0_0_0_2px_var(--color-tx)]')}
              style={{ left: columnX(index), top: top + row * pitch, width: size, height: size }}>
              {disabled ? <OffTile /> : <EncodedHeatmap map={item.map} label="" signed fill />}
            </button>
          })}
          <p className={cn('absolute whitespace-nowrap text-center text-xs', active ? 'text-tx' : 'text-tx3')} style={{ left: columnX(index) - space / 2, width: size + space, top: top + SHOWN * pitch + 4 }}>{layerTitle(activation.layer_id, narrow)}</p>
        </div>
      })}
    </div>
    <div className="relative h-3" aria-hidden="true"><svg width="26" height="13" className="absolute top-0 z-10" style={{ left: columnX(STAGES.indexOf(stage)) + size / 2 - 13 }}><path d="M0 12.5L13 1L26 12.5" fill="var(--color-bg)" stroke="var(--color-edge)" /></svg></div>
  </div>
}

/** A channel set to zero everywhere. */
export function OffTile() {
  return <svg viewBox="0 0 40 40" className="block h-full w-full" aria-hidden="true"><rect width="40" height="40" fill="#f7f7f5" /><path d="M8 8L32 32M32 8L8 32" stroke="var(--color-neg)" strokeWidth="2.5" strokeLinecap="round" /></svg>
}
