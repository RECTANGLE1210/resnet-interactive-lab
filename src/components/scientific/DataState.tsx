import type { ReactNode } from 'react'
import type { Resource } from '../../hooks/useResource'
import { Btn } from '../controls/Controls'
import { Empty } from '../layout/Panels'

/** `height` reserves the space of the finished view so nothing jumps when data arrives. */
export function DataState<T>({ resource, retry, children, height }: { resource: Resource<T>; retry: () => void; children: (data: T) => ReactNode; height?: number }) {
  if (resource.status === 'loading') return <Empty kind="loading" height={height} />
  if (resource.status === 'error') return <div className="space-y-3"><Empty kind="error" text={resource.message} /><Btn onClick={retry}>Retry</Btn></div>
  return children(resource.value)
}
