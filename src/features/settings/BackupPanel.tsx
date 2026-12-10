import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { LOCALE_TAG } from '../../i18n'
import { Button } from '../../ui/Button'
import { ExportBackupDialog, ImportBackupDialog } from '../backup/BackupDialogs'

const REMINDER_DAYS = [0, 1, 3, 7, 14, 30]

export function BackupPanel() {
  const { t } = useTranslation()
  const { settings, update } = useSettings()
  const locale = LOCALE_TAG[settings.language]
  const [exp, setExp] = useState(false)
  const [imp, setImp] = useState(false)
  return (
    <section className="card space-y-3" aria-labelledby="bk-h">
      <h2 id="bk-h" className="font-semibold">{t('backup.title')}</h2>
      <p className="text-sm">
        {settings.lastBackupAt
          ? t('backup.last', { date: new Date(settings.lastBackupAt).toLocaleString(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) })
          : t('backup.never')}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => setExp(true)}>{t('backup.export')}</Button>
        <Button onClick={() => setImp(true)}>{t('backup.import')}</Button>
      </div>
      <label className="block">
        <span className="label">{t('backup.reminder')}</span>
        <select className="input mt-1" value={settings.backupReminderDays} onChange={(e) => void update({ backupReminderDays: Number(e.target.value) })}>
          {REMINDER_DAYS.map((d) => <option key={d} value={d}>{d === 0 ? t('backup.reminderOff') : t('backup.everyDays', { count: d })}</option>)}
        </select>
      </label>
      <p className="text-sm text-muted">{t('backup.transferHelp')}</p>
      <ExportBackupDialog open={exp} onClose={() => setExp(false)} />
      <ImportBackupDialog open={imp} onClose={() => setImp(false)} />
    </section>
  )
}

/** True when the reminder interval has passed since the last backup. */
export const backupDue = (lastBackupAt: number | undefined, days: number, now = Date.now()) =>
  days > 0 && (!lastBackupAt || now - lastBackupAt >= days * 86_400_000)
