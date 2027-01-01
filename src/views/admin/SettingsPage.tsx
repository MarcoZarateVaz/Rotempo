import type { ComponentType, ReactNode, SVGProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams } from 'react-router'
import { AlertIcon, BackIcon, CameraIcon, ClockIcon, FolderIcon, PhoneIcon, RefreshIcon, SaveIcon, ShieldIcon, SpreadsheetIcon } from '../../ui/icons'
import { SecurityPanel } from '../../features/settings/SecurityPanel'
import { BackupPanel, backupDue } from '../../features/settings/BackupPanel'
import { DataPanel } from '../../features/settings/DataPanel'
import { StoragePanel } from '../../features/settings/StoragePanel'
import { WorkPanel } from '../../features/settings/WorkPanel'
import { PhotoSettingsPanel } from '../../features/settings/PhotoSettingsPanel'
import { TorqueLimitsPanel, TorqueSettingsPanel } from '../../features/settings/TorqueSettingsPanel'
import { LanguageSwitcher } from '../../ui/LanguageSwitcher'
import { ThemeSwitcher } from '../../ui/ThemeSwitcher'
import { GuideLink } from '../../ui/GuideLink'
import { LinkList, LinkRow } from '../../ui/LinkList'
import { DevicePanel } from '../../features/device/DevicePanel'
import { SyncPanel } from '../../features/sync/SyncPanel'
import { ExcelExport, ReportHeader } from '../../features/reports/ReportsPage'
import { useDevice } from '../../ui/useDevice'
import { useSettings } from '../../stores/settingsStore'

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>
interface Group { id: string; icon: Icon; /** Not on a technician's phone. */ lead?: boolean; content: ReactNode }

/** What each row of Settings opens (1.50). Titles and what is inside: settings.group.<id> and settings.groupHelp.<id>. */
const GROUPS: Group[] = [
  { id: 'mode', icon: RefreshIcon, content: <SyncPanel /> },
  { id: 'phone', icon: PhoneIcon, content: <><DevicePanel /><Choice id="lang" label="lang.label"><LanguageSwitcher /></Choice><Choice id="theme" label="theme.label"><ThemeSwitcher /></Choice></> },
  { id: 'backup', icon: SaveIcon, content: <><BackupPanel /><LocalOnly /><StoragePanel /><DataPanel /></> },
  { id: 'pin', icon: ShieldIcon, content: <SecurityPanel /> },
  { id: 'schedule', icon: ClockIcon, content: <WorkPanel /> },
  { id: 'measures', icon: CameraIcon, content: <><PhotoSettingsPanel /><TorqueSettingsPanel /><TorqueLimitsPanel /></> },
  { id: 'reports', icon: SpreadsheetIcon, lead: true, content: <><ExcelExport /><ReportHeader /></> },
]

/** Settings: a short list, and each row opens its own page (1.50, Joker). */
export function SettingsPage() {
  const { t } = useTranslation()
  const { tech } = useDevice()
  const settings = useSettings((s) => s.settings)
  const row = ({ id, icon }: Group) => (
    <LinkRow key={id} to={`/admin/settings/${id}`} icon={icon} title={t(`settings.group.${id}`)} help={id === 'mode' ? t(settings.syncOn ? 'sync.mode.on' : 'sync.mode.off') : t(`settings.groupHelp.${id}`)}
      warn={id === 'backup' && backupDue(settings.lastBackupAt, settings.backupReminderDays) ? t('backup.missing') : undefined} />
  )
  const [mode, phone, ...rest] = GROUPS.filter((g) => !g.lead || !tech)
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{t('settings.title')}</h1>
      <LinkList label={t('settings.title')}>
        {row(mode!)}
        {row(phone!)}
        <LinkRow to="/admin/names" icon={FolderIcon} title={t('names.title')} help={t('names.settingsHelp')} />
        {rest.map(row)}
      </LinkList>
      <section className="card flex flex-wrap items-center gap-3" aria-labelledby="guide-h">
        <div className="mr-auto min-w-0 max-w-prose">
          <h2 id="guide-h" className="font-semibold">{t('guide.title')}</h2>
          <p className="text-sm text-muted">{t('guide.help')}</p>
        </div>
        <GuideLink />
      </section>
      <p className="text-sm text-muted">{t('settings.version', { version: __APP_VERSION__ })}</p>
    </div>
  )
}

export function SettingsGroupPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { tech } = useDevice()
  const group = GROUPS.find((g) => g.id === id && (!g.lead || !tech))
  if (!group) return <Navigate to="/admin/settings" replace />
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <Link to="/admin/settings" className="-ml-1 -mt-2 inline-flex min-h-11 items-center gap-2 px-1 text-muted hover:text-text"><BackIcon size={20} aria-hidden />{t('settings.title')}</Link>
        <h1 className="text-2xl font-bold tracking-tight">{t(`settings.group.${group.id}`)}</h1>
      </div>
      {group.content}
    </div>
  )
}

function Choice({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <section className="card flex flex-wrap items-center gap-3" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="mr-auto font-semibold">{t(label)}</h2>
      {children}
    </section>
  )
}

function LocalOnly() {
  const { t } = useTranslation()
  const sync = useSettings((s) => s.settings.syncOn)
  return (
    <section className="card">
      <p className="flex items-center gap-2 font-semibold"><ShieldIcon /> {t(sync ? 'sync.notOnlyHere' : 'settings.localOnly')}</p>
      <p className="mt-2 flex items-start gap-2 text-sm text-muted"><AlertIcon className="shrink-0 text-alert" /> {t('settings.eraseWarning')}</p>
    </section>
  )
}
