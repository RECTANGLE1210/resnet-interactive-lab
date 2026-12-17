import type { ReactNode } from 'react'
import type { Layer } from '../../types/experiments'

export function ArchDiagram({ skip, n, selected, onSelect, animate = false, compact, catalog, branchOff }: { skip: boolean; n: number; selected?: number | null; onSelect?: (b: number) => void; animate?: boolean; compact?: boolean; catalog?: Layer[]; branchOff?: boolean }) {
  const H = compact ? 120 : 190
  const W = 1060
  const stageW = 215
  const bw = Math.min(26, (stageW - 20) / n - 4)
  const boxes: ReactNode[] = []
  const col = skip ? ['#dbeafe', '#bfdbfe', '#93c5fd'] : ['#ffedd5', '#fed7aa', '#fdba74']
  const lab = ['32×32×16', '16×16×32', '8×8×64']
  for (let s = 0; s < 3; s++) {
    const x0 = 150 + s * (stageW + 10)
    boxes.push(<rect key={'st' + s} x={x0} y={H * 0.2} width={stageW} height={H * 0.62} rx="6" fill="none" stroke="#cbd5e1" />)
    boxes.push(<text key={'sl' + s} x={x0 + 8} y={H * 0.2 + 14} fontSize="11" fill="#475569" fontFamily="JetBrains Mono">Stage {s + 1} · {lab[s]}</text>)
    for (let b = 0; b < n; b++) {
      const id = s * n + b + 1
      const x = x0 + 10 + b * (bw + 4)
      const y = H * 0.5 - 10
      const sel = selected === id
      const layer = catalog?.[id - 1]
      const adapted = s > 0 && b === 0
      boxes.push(
        <g key={`b${s}-${b}`} onClick={() => onSelect?.(id)} className={onSelect ? 'cursor-pointer' : ''} role={onSelect ? 'button' : undefined} aria-label={layer?.layer_id ?? 'Block ' + id} tabIndex={onSelect ? 0 : undefined} aria-pressed={onSelect ? sel : undefined} onKeyDown={(e) => { if (onSelect && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelect(id) } }}>
          <rect x={x} y={y} width={bw} height={34} rx="3" fill={sel ? '#2563eb' : col[s]} stroke={sel ? '#0f172a' : 'none'} />
          {layer && <title>{layer.layer_id} · {layer.shape.join(' × ')}</title>}
          {sel && branchOff && <path d={`M${x} ${y + 33} l${bw} -32`} stroke="#fb7185" strokeWidth="3" />}
          {skip && <path d={`M${x - 2} ${y} C${x - 2} ${y - 26} ${x + bw + 2} ${y - 26} ${x + bw + 2} ${y}`} fill="none" stroke="#2563eb" strokeWidth="1.8" className={animate && !adapted ? 'flow' : ''} strokeDasharray={adapted ? '3 3' : undefined}><title>{adapted ? 'Shape-compatible shortcut' : 'Identity shortcut'}</title></path>}
        </g>,
      )
    }
  }
  const node = (x: number, w: number, t: string, c = '#f8fafc') => (
    <g key={t}><rect x={x} y={H * 0.5 - 22} width={w} height={44} rx="6" fill={c} stroke="#cbd5e1" /><text x={x + w / 2} y={H * 0.5 + 4} textAnchor="middle" fontSize="11" fill="#0f172a">{t}</text></g>
  )
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role={onSelect ? 'group' : 'img'} aria-label={skip ? 'Residual network architecture with shortcut connections' : 'Plain network architecture'}>
      {node(4, 50, 'Image')}{node(70, 66, 'Conv 3×3')}
      {boxes}
      {node(150 + 3 * 225 + 4, 50, 'GAP')}{node(150 + 3 * 225 + 60, 50, 'FC')}{node(992, 64, 'Output')}
      <path d={`M975 ${H / 2} H992`} stroke="#64748b" />
      <path d={`M54 ${H / 2} H70 M136 ${H / 2} H150`} stroke="#64748b" />
    </svg>
  )
}
