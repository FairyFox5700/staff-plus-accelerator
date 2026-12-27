import { QUARANTINE_PREFIX } from '../domain/persistence'
import type { StorageLike } from '../domain/persistence'

/** In-memory Web Storage stand-in with switches to simulate quota and privacy-mode failures. */
export class MemoryStorage implements StorageLike {
  data = new Map<string, string>()
  failWrites = false
  failReads = false
  get length() { return this.data.size }
  key(index: number) { return [...this.data.keys()][index] ?? null }
  getItem(key: string) { if (this.failReads) throw new Error('storage disabled'); return this.data.get(key) ?? null }
  setItem(key: string, value: string) { if (this.failWrites) throw new Error('QuotaExceededError'); this.data.set(key, value) }
  removeItem(key: string) { this.data.delete(key) }
  quarantined() { return [...this.data.keys()].filter(k => k.startsWith(QUARANTINE_PREFIX)).sort() }
}
