import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatBytes, getStorageInfo, isLowSpace, requestPersistence, type StorageInfo } from '../../domain/storage'
import { Button } from '../../ui/Button'
import { AlertIcon, CheckIcon } from '../../ui/icons'
import { useLocale } from '../../ui/hooks'

/** Space used on this device, and whether the browser may clear it. */
export function StoragePanel() {
  const { t } = useTranslation()
  const locale = useLocale()
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const refresh = useCallback(() => void getStorageInfo().then(setInfo), [])
  useEffect(refresh, [refresh])
  if (!info?.supported) return null
  const used = (info.usage / Math.max(info.quota, 1)) * 100
  return (
    <section className="card" aria-labelledby="storage-h">
      <h2 id="storage-h" className="font-semibold">{t('settings.storage')}</h2>
      <p className="mt-2 tabular-nums">{t('settings.used', { used: formatBytes(info.usage, locale), quota: formatBytes(info.quota, locale) })}</p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-label={t('settings.storage')}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(used)}>
        <div className={`grow-x h-full rounded-full ${isLowSpace(info) ? 'bg-alert' : 'bg-ok'}`} style={{ width: `${Math.max(1, used)}%` }} />
      </div>
      {isLowSpace(info) && <p className="mt-2 flex items-center gap-2 text-alert"><AlertIcon /> {t('settings.lowSpace')}</p>}
      <p className="mt-3 flex items-center gap-2 text-sm">
        {info.persisted ? <CheckIcon className="text-ok" /> : <AlertIcon className="text-accent" />}
        {info.persisted ? t('settings.persisted') : t('settings.notPersisted')}
      </p>
      {!info.persisted && <Button className="mt-2" onClick={() => void requestPersistence().then(refresh)}>{t('settings.requestPersist')}</Button>}
    </section>
  )
}
