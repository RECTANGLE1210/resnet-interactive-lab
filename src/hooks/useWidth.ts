import { useEffect, useRef, useState } from 'react'

/** Tracks an element's content width in whole pixels, so SVG text keeps its size. */
export function useWidth(initial = 320) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(100, Math.floor(entry.contentRect.width))))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}
