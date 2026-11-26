import type { ReactNode } from 'react'
import type { Resource } from '../../hooks/useResource'
import { Btn } from '../controls/Controls'
import { Empty } from '../layout/Panels'

export function DataState<T>({ resource, retry, children }: { resource: Resource<T>; retry: () => void; children: (data: T) => ReactNode }) {
  if (resource.status === 'loading') return <Empty kind="loading" />
  if (resource.status === 'error') return <div className="space-y-2"><Empty kind="error" text={resource.message} /><Btn onClick={retry}>Retry</Btn></div>
  return children(resource.value)
}
