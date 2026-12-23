import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { getStorageInfo, requestPersistence } from '../../domain/storage'
import { useSettings } from '../../stores/settingsStore'
import { useFormat } from '../../ui/hooks'
import { Button } from '../../ui/Button'
import { AlertIcon } from '../../ui/icons'
import { ExportBackupDialog } from '../backup/BackupDialogs'
import { backupDue } from './BackupPanel'

/**
 * Everything lives only on this device: remind when a backup is due, and offer to stop the browser from
 * clearing the data. `line` (1.50, a technician's phone): one line, out of the way of the work.
 */
export function BackupNotice({ hasData, line }: { hasData: boolean; line?: boolean }) {
  const { t } = useTranslation()
  const f = useFormat()
  const settings = useSettings((s) => s.settings)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => {
    let alive = true
    void getStorageInfo().then((i) => { if (alive) setPersisted(!i.supported || i.persisted) })
    return () => { alive = false }
  }, [])
  const [backup, setBackup] = useState(false)
  // Shipped jobs count too: the lead's phone keeps everyone's work after the open ones are done.
  const anyJob = (useLiveQuery(() => db.jobs.count(), []) ?? 0) > 0
  const due = (hasData || anyJob) && backupDue(settings.lastBackupAt, settings.backupReminderDays)
  const unsafe = hasData && persisted === false
  const protect = () => void requestPersistence().then((ok) => setPersisted(ok))
  if (!due && !unsafe) return null
  const dialog = <ExportBackupDialog open={backup} onClose={() => setBackup(false)} />
  if (line) return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-1.5 text-sm text-muted">
      {dialog}
      <AlertIcon size={18} className="shrink-0 text-warn" />
      <span>{due ? t('backup.missing') : t('backup.unprotected')} ·</span>
      <button type="button" className="min-h-11 px-1 font-medium text-text underline underline-offset-4" onClick={due ? () => setBackup(true) : protect}
        aria-label={due ? `${t('backup.missing')}: ${t('backup.doIt')}` : `${t('backup.unprotected')}: ${t('backup.protectIt')}`}>{due ? t('backup.doIt') : t('backup.protectIt')}</button>
    </div>
  )
  return (
    <div role="status" className="notice notice-warn flex-col gap-3 sm:flex-row sm:items-center">
      {dialog}
      <span className="flex flex-1 items-start gap-2">
        <AlertIcon className="mt-0.5 shrink-0 text-warn" />
        <span>
          {due && (settings.lastBackupAt ? t('backup.reminderDue', { date: f.date(settings.lastBackupAt) }) : t('backup.reminderNever'))}
          {due && unsafe && ' '}
          {unsafe && t('work.notPersisted')}
        </span>
      </span>
      <span className="flex flex-wrap gap-2">
        {due && <Button variant="primary" onClick={() => setBackup(true)}>{t('work.backupNow')}</Button>}
        {unsafe && <Button onClick={protect}>{t('work.protectData')}</Button>}
      </span>
    </div>
  )
}
