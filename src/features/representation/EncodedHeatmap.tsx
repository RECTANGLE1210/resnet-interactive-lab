import { useMemo, useState } from 'react'
import { diverge, Heatmap, Legend, magnitude } from '../../components/charts/Heatmap'
import { decodeMap } from '../../lib/data/adapters/experiment'
import { compact } from '../../lib/format'
import type { EncodedMap } from '../../types/experiments'

const signedColor = (fraction: number) => diverge(fraction * 2 - 1)

export function EncodedHeatmap({ map, label, size = 148, signed, cmap, inspect, legend, fill }: {
  map: EncodedMap; label: string; size?: number; signed?: boolean; cmap?: (value: number) => number[];
  inspect?: boolean; legend?: string; fill?: boolean;
}) {
  const [point, setPoint] = useState<[number, number] | null>(null)
  const data = useMemo(() => Array.from({ length: map.height }, (_, y) =>
    Array.from({ length: map.width }, (_, x) => decodeMap(map, x, y)!)), [map])
  const useSigned = Boolean(signed) && map.min < 0
  const extent = Math.max(Math.abs(map.min), Math.abs(map.max))
  const range = useMemo<[number, number]>(() => useSigned ? [-extent, extent] : [map.min, map.max], [useSigned, extent, map.min, map.max])
  const colors = cmap ?? (useSigned ? signedColor : magnitude)
  const shown = point && point[0] < map.height && point[1] < map.width ? point : undefined
  return <div className={fill ? 'h-full w-full' : 'max-w-full'}>
    <Heatmap data={data} label={label} size={size} cmap={colors} range={range} className={fill ? '!h-full !w-full' : undefined}
      selected={inspect ? shown : undefined} onHover={inspect ? (row, column) => setPoint([row, column]) : undefined}
      onCell={inspect ? (row, column) => setPoint([row, column]) : undefined} />
    {legend && <div className="mt-2" style={{ maxWidth: size }}><Legend label={legend} min={compact(range[0])} middle={useSigned ? '0' : undefined} max={compact(range[1])} cmap={colors} /></div>}
    {inspect && <p className="mt-1 min-h-5 text-xs text-tx3">{shown ? `Row ${shown[0] + 1}, column ${shown[1] + 1}: about ${compact(data[shown[0]][shown[1]])}` : 'Point at the map to read a value.'}</p>}
  </div>
}
