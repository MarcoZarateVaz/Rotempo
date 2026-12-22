import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { formatBytes, getStorageInfo, isLowSpace, requestPersistence, type StorageInfo } from '../../domain/storage'
import { Button, buttonBase, buttonSize, buttonVariants } from '../../ui/Button'
import { AlertIcon, CheckIcon, ShieldIcon } from '../../ui/icons'
import { useLocale } from '../../ui/hooks'
import { SecurityPanel } from '../../features/settings/SecurityPanel'
import { BackupPanel } from '../../features/settings/BackupPanel'
import { DataPanel } from '../../features/settings/DataPanel'
import { WorkPanel } from '../../features/settings/WorkPanel'
import { PhotoSettingsPanel } from '../../features/settings/PhotoSettingsPanel'
import { TorqueLimitsPanel, TorqueSettingsPanel } from '../../features/settings/TorqueSettingsPanel'
import { LanguageSwitcher } from '../../ui/LanguageSwitcher'
import { ThemeSwitcher } from '../../ui/ThemeSwitcher'
import { GuideLink } from '../../ui/GuideLink'
import { DevicePanel } from '../../features/device/DevicePanel'
import { ExcelExport, ReportHeader } from '../../features/reports/ReportsPage'
import { useDevice } from '../../ui/useDevice'

export function SettingsPage() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { tech } = useDevice()
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const refresh = useCallback(() => void getStorageInfo().then(setInfo), [])
  useEffect(refresh, [refresh])

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('settings.title')}</h1>

      <DevicePanel />

      <section className="card flex flex-wrap items-center gap-3" aria-labelledby="names-h">
        <div className="mr-auto min-w-0 max-w-prose">
          <h2 id="names-h" className="font-semibold">{t('names.title')}</h2>
          <p className="text-sm text-muted">{t('names.settingsHelp')}</p>
        </div>
        <Link to="/admin/names" className={`${buttonBase} ${buttonSize()} ${buttonVariants.secondary}`}>{t('names.open')}</Link>
      </section>

      <section className="card flex flex-wrap items-center gap-3" aria-labelledby="lang-h">
        <h2 id="lang-h" className="mr-auto font-semibold">{t('lang.label')}</h2>
        <LanguageSwitcher />
      </section>

      <section className="card flex flex-wrap items-center gap-3" aria-labelledby="theme-h">
        <h2 id="theme-h" className="mr-auto font-semibold">{t('theme.label')}</h2>
        <ThemeSwitcher />
      </section>

      <section className="card flex flex-wrap items-center gap-3" aria-labelledby="guide-h">
        <div className="mr-auto min-w-0 max-w-prose">
          <h2 id="guide-h" className="font-semibold">{t('guide.title')}</h2>
          <p className="text-sm text-muted">{t('guide.help')}</p>
        </div>
        <GuideLink />
      </section>

      <section className="card">
        <p className="flex items-center gap-2 font-semibold"><ShieldIcon /> {t('settings.localOnly')}</p>
        <p className="mt-2 flex items-start gap-2 text-sm text-muted"><AlertIcon className="shrink-0 text-alert" /> {t('settings.eraseWarning')}</p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <SecurityPanel />
        <BackupPanel />
        <WorkPanel />
        <DataPanel />
        {!tech && <ExcelExport />}
        {!tech && <ReportHeader />}
        <PhotoSettingsPanel />
        <TorqueSettingsPanel />
        <TorqueLimitsPanel />
        <section className="card" aria-labelledby="storage-h">
          <h2 id="storage-h" className="font-semibold">{t('settings.storage')}</h2>
          {info?.supported && (
            <>
              <p className="mt-2 tabular-nums">{t('settings.used', { used: formatBytes(info.usage, locale), quota: formatBytes(info.quota, locale) })}</p>
              <div className="mt-2 h-3 overflow-hidden rounded border border-border bg-surface" role="progressbar" aria-label={t('settings.storage')}
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((info.usage / Math.max(info.quota, 1)) * 100)}>
                <div className={`h-full ${isLowSpace(info) ? 'bg-alert' : 'bg-ok'}`} style={{ width: `${Math.max(1, (info.usage / Math.max(info.quota, 1)) * 100)}%` }} />
              </div>
              {isLowSpace(info) && <p className="mt-2 flex items-center gap-2 text-alert"><AlertIcon /> {t('settings.lowSpace')}</p>}
              <p className="mt-3 flex items-center gap-2 text-sm">
                {info.persisted ? <CheckIcon className="text-ok" /> : <AlertIcon className="text-accent" />}
                {info.persisted ? t('settings.persisted') : t('settings.notPersisted')}
              </p>
              {!info.persisted && <Button className="mt-2" onClick={() => void requestPersistence().then(refresh)}>{t('settings.requestPersist')}</Button>}
            </>
          )}
        </section>
      </div>
      <p className="text-sm text-muted">{t('settings.version', { version: __APP_VERSION__ })}</p>
    </div>
  )
}
