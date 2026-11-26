import { useMemo, useState } from 'react'
import { diverge, Heatmap, Legend, viridis } from '../../components/charts/Heatmap'
import { decodeMap } from '../../lib/data/adapters/experiment'
import type { EncodedMap } from '../../types/experiments'

const signedColor = (fraction: number) => diverge(fraction * 2 - 1)
const valueText = (value: number) => value.toPrecision(5)

export function EncodedHeatmap({ map, label, size = 148, signed, cmap, inspect, legend, fill }: {
  map: EncodedMap; label: string; size?: number; signed?: boolean; cmap?: (value: number) => number[];
  inspect?: boolean; legend?: boolean; fill?: boolean;
}) {
  const [coordinates, setCoordinates] = useState<[number, number]>([0, 0])
  const data = useMemo(() => Array.from({ length: map.height }, (_, y) =>
    Array.from({ length: map.width }, (_, x) => decodeMap(map, x, y)!)), [map])
  const useSigned = signed && map.min < 0
  const extent = Math.max(Math.abs(map.min), Math.abs(map.max))
  const range = useMemo<[number, number]>(() => useSigned ? [-extent, extent] : [map.min, map.max], [useSigned, extent, map.min, map.max])
  const colors = cmap ?? (useSigned ? signedColor : viridis)
  const point: [number, number] = [Math.min(coordinates[0], map.height - 1), Math.min(coordinates[1], map.width - 1)]
  return <div className={fill ? 'h-full w-full' : 'max-w-full'}>
    <Heatmap data={data} label={label} size={size} cmap={colors} range={range} className={fill ? '!h-full !w-full' : undefined}
      selected={inspect ? point : undefined} onHover={inspect ? (row, col) => setCoordinates([row, col]) : undefined}
      onCell={inspect ? (row, col) => setCoordinates([row, col]) : undefined} />
    {legend && <div className="mt-2"><Legend label={label} min={valueText(range[0])} max={valueText(range[1])} cmap={colors} /></div>}
    {inspect && <p className="mt-2 font-mono text-xs text-tx2">x {point[1]} · y {point[0]} · approximate value {valueText(data[point[0]][point[1]])}</p>}
  </div>
}
