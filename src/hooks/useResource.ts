import { useEffect, useState } from 'react'

type Outcome<T> = { status: 'ready'; value: T } | { status: 'error'; message: string }
export type Resource<T> = Outcome<T> | { status: 'loading' }

export function useResource<T>(key: string, load: () => Promise<T>): [Resource<T>, () => void] {
  const [attempt, setAttempt] = useState(0)
  const [response, setResponse] = useState<{ key: string; attempt: number; outcome: Outcome<T> }>()
  useEffect(() => {
    let current = true
    const finish = (outcome: Outcome<T>) => {
      if (current) setResponse({ key, attempt, outcome })
    }
    void Promise.resolve().then(load).then(
      (value) => finish({ status: 'ready', value }),
      (error: unknown) => finish({ status: 'error', message: error instanceof Error ? error.message : 'Could not load experimental data.' }),
    )
    return () => { current = false }
  }, [key, attempt])
  return [response?.key === key && response.attempt === attempt ? response.outcome : { status: 'loading' }, () => setAttempt((previous) => previous + 1)]
}
