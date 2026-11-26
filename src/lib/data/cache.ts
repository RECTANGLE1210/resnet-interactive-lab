export class RequestCache {
  private readonly results = new Map<string, unknown>()
  private readonly pending = new Map<string, Promise<unknown>>()

  private readonly limit: number

  constructor(limit: number) {
    this.limit = limit
  }

  get<T>(key: string, load: () => Promise<T>): Promise<T> {
    const inflight = this.pending.get(key)
    if (inflight) return inflight as Promise<T>
    if (this.results.has(key)) {
      const hit = this.results.get(key) as T
      this.results.delete(key)
      this.results.set(key, hit)
      return Promise.resolve(hit)
    }
    const request = Promise.resolve().then(load).then((value) => {
      this.results.set(key, value)
      if (this.results.size > this.limit) {
        const oldest = this.results.keys().next().value
        if (oldest !== undefined) this.results.delete(oldest)
      }
      return value
    }).finally(() => this.pending.delete(key))
    this.pending.set(key, request)
    return request
  }
}
