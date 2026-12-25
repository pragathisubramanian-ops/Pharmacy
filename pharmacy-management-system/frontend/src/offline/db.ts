import Dexie, { type EntityTable } from 'dexie'

export interface PendingSale {
  transactionId: string
  payload: unknown
  createdAt: string
  status: 'pending' | 'syncing' | 'failed'
  attempts: number
  lastError?: string
}

export interface SyncMeta {
  key: string
  value: string
}

class PharmacyOfflineDb extends Dexie {
  pendingSales!: EntityTable<PendingSale, 'transactionId'>
  syncMeta!: EntityTable<SyncMeta, 'key'>

  constructor() {
    super('my-pharmacy-offline')
    this.version(1).stores({
      pendingSales: 'transactionId, status, createdAt',
      syncMeta: 'key',
    })
  }
}

export const offlineDb = new PharmacyOfflineDb()

export async function queueOfflineSale(payload: unknown) {
  const transactionId = crypto.randomUUID()
  await offlineDb.pendingSales.put({
    transactionId,
    payload,
    createdAt: new Date().toISOString(),
    status: 'pending',
    attempts: 0,
  })
  return transactionId
}

export function pendingSaleCount() {
  return offlineDb.pendingSales.count()
}
