/** Storage quota helpers (navigator.storage). Pure formatting lives here for testing. */
export interface StorageInfo {
  usage: number
  quota: number
  persisted: boolean
  supported: boolean
}

export const LOW_SPACE_RATIO = 0.8

export async function getStorageInfo(): Promise<StorageInfo> {
  const s = navigator.storage
  if (!s?.estimate) return { usage: 0, quota: 0, persisted: false, supported: false }
  const { usage = 0, quota = 0 } = await s.estimate()
  const persisted = s.persisted ? await s.persisted() : false
  return { usage, quota, persisted, supported: true }
}

export async function requestPersistence(): Promise<boolean> {
  return navigator.storage?.persist ? navigator.storage.persist() : false
}

export const isLowSpace = (info: Pick<StorageInfo, 'usage' | 'quota'>) =>
  info.quota > 0 && info.usage / info.quota >= LOW_SPACE_RATIO

export function formatBytes(bytes: number, locale: string): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const
  let value = bytes
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i++
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: units[i],
    unitDisplay: 'short',
    maximumFractionDigits: value < 10 && i > 0 ? 1 : 0,
  }).format(value)
}
