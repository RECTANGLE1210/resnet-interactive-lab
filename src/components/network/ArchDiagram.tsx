import type { Layer } from '../../types/experiments'

const STAGES = ['stage1', 'stage2', 'stage3'] as const

/** Block-level drawing of a CIFAR network, built from the layer catalog. */
export function ArchDiagram({ skip, blocks, selected, onSelect }: { skip: boolean; blocks: Layer[]; selected?: string; onSelect?: (layer: string) => void }) {
  const [width, height, start, stageWidth] = [1060, 112, 118, 262]
  const perStage = blocks.length / 3
  const step = (stageWidth - 16) / perStage
  const size = Math.min(step - 5, 40)
  const color = skip ? 'var(--color-res)' : 'var(--color-plain)'
  const pale = skip ? 'var(--color-res-pale)' : 'var(--color-plain-pale)'
  const y = 58
  const end = (x: number, w: number, label: string) => <g key={label}><rect x={x} y={y - 17} width={w} height="34" rx="3" fill="var(--color-surf)" stroke="var(--color-edge)" /><text x={x + w / 2} y={y + 5} textAnchor="middle" fontSize="13" fill="var(--color-tx)">{label}</text></g>
  return <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role={onSelect ? 'group' : 'img'} aria-label={(skip ? 'Residual' : 'Plain') + ' network with ' + blocks.length + ' blocks in three stages'}>
    <path d={`M40 ${y}H1010`} stroke="var(--color-edge)" strokeWidth="1.5" />
    {end(2, 48, 'Image')}{end(62, 44, 'Conv')}
    {STAGES.map((stage, stageIndex) => {
      const own = blocks.filter((block) => block.stage === stage)
      const x0 = start + stageIndex * (stageWidth + 8)
      return <g key={stage}>
        <text x={x0 + 8} y={104} fontSize="13" fill="var(--color-tx2)">Stage {stageIndex + 1}, {own[0]?.shape[1]} × {own[0]?.shape[2]}, {own[0]?.channels} channels</text>
        {own.map((block, index) => {
          const x = x0 + 8 + index * step
          const active = selected === block.layer_id
          const adapted = stageIndex > 0 && index === 0
          return <g key={block.layer_id} role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined} aria-pressed={onSelect ? active : undefined} aria-label={onSelect ? block.layer_id : undefined}
            className={onSelect ? 'cursor-pointer [&:focus-visible>rect]:stroke-focus' : undefined} onClick={() => onSelect?.(block.layer_id)}
            onKeyDown={(event) => { if (onSelect && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onSelect(block.layer_id) } }}>
            <rect x={x} y={y - 17} width={size} height="34" rx="3" fill={active ? color : pale} stroke={active ? 'var(--color-tx)' : color} strokeWidth={active ? 2 : 1.2} />
            {skip && <path d={`M${x - 2.5} ${y}V${y - 26}Q${x - 2.5} ${y - 34} ${x + 5} ${y - 34}H${x + size - 5}Q${x + size + 2.5} ${y - 34} ${x + size + 2.5} ${y - 26}V${y}`} fill="none" stroke={color} strokeWidth="1.8" strokeDasharray={adapted ? '3 3' : undefined}><title>{adapted ? 'Shortcut adapted to the new shape' : 'Identity shortcut'}</title></path>}
          </g>
        })}
      </g>
    })}
    {end(930, 60, 'Average')}{end(1000, 58, 'Output')}
  </svg>
}
