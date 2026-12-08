import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LOCALE_TAG } from '../../i18n'
import { useSettings } from '../../stores/settingsStore'
import { formatBytes, getStorageInfo, isLowSpace, requestPersistence, type StorageInfo } from '../../domain/storage'
import { Button } from '../../ui/Button'
import { AlertIcon, CheckIcon, ShieldIcon } from '../../ui/icons'

export function SettingsPage() {
  const { t } = useTranslation()
  const locale = LOCALE_TAG[useSettings((s) => s.settings.language)]
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const refresh = useCallback(() => void getStorageInfo().then(setInfo), [])
  useEffect(refresh, [refresh])

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('settings.title')}</h1>

      <section className="rounded-xl border border-border bg-surface-2 p-4">
        <p className="flex items-center gap-2 font-semibold"><ShieldIcon /> {t('settings.localOnly')}</p>
        <p className="mt-2 flex items-start gap-2 text-sm text-muted"><AlertIcon className="shrink-0 text-alert" /> {t('settings.eraseWarning')}</p>
      </section>

      <section className="rounded-xl border border-border bg-surface-2 p-4" aria-labelledby="storage-h">
        <h2 id="storage-h" className="font-semibold">{t('settings.storage')}</h2>
        {info?.supported && (
          <>
            <p className="mt-2 tabular-nums">
              {t('settings.used', { used: formatBytes(info.usage, locale), quota: formatBytes(info.quota, locale) })}
            </p>
            <div className="mt-2 h-3 overflow-hidden rounded bg-surface border border-border" role="progressbar"
              aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((info.usage / Math.max(info.quota, 1)) * 100)}>
              <div className={`h-full ${isLowSpace(info) ? 'bg-alert' : 'bg-ok'}`}
                style={{ width: `${Math.max(1, (info.usage / Math.max(info.quota, 1)) * 100)}%` }} />
            </div>
            {isLowSpace(info) && <p className="mt-2 flex items-center gap-2 text-alert"><AlertIcon /> {t('settings.lowSpace')}</p>}
            <p className="mt-3 flex items-center gap-2 text-sm">
              {info.persisted ? <CheckIcon className="text-ok" /> : <AlertIcon className="text-accent" />}
              {info.persisted ? t('settings.persisted') : t('settings.notPersisted')}
            </p>
            {!info.persisted && (
              <Button className="mt-2" onClick={() => void requestPersistence().then(refresh)}>{t('settings.requestPersist')}</Button>
            )}
          </>
        )}
      </section>

      <p className="text-sm text-muted">{t('settings.version', { version: __APP_VERSION__ })}</p>
    </div>
  )
}
