import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { db } from '../../data/db'
import { backupFileName, createBackup, NewerFileError, readBackup, restoreBackup, summarize, type BackupPayload, type RestoreMode } from '../../data/backup'
import { WrongPasswordError } from '../../security/crypto'
import { downloadBytes, readFileBytes } from '../../ui/files'
import { useSettings } from '../../stores/settingsStore'
import { LOCALE_TAG } from '../../i18n'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { useLiveQuery } from 'dexie-react-hooks'

export const MIN_BACKUP_PASSWORD = 8

export function ExportBackupDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const update = useSettings((s) => s.update)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  // Data only by default; photos need a second "yes" because the file gets much bigger.
  const [photos, setPhotos] = useState(false)
  const [askPhotos, setAskPhotos] = useState(false)
  const photoCount = useLiveQuery(async () => (open ? (await db.photos.toArray()).filter((p) => !p.deletedAt).length : 0), [open]) ?? 0
  const [failed, setFailed] = useState(false)
  const valid = pw.length >= MIN_BACKUP_PASSWORD && pw === pw2
  const close = () => {
    setPw(''); setPw2(''); setDone(false); setFailed(false); setPhotos(false); onClose()
  }
  const run = async () => {
    setBusy(true)
    setFailed(false)
    try {
      const bytes = await createBackup(db, pw, { photos })
      downloadBytes(bytes, backupFileName(new Date(), photos))
      await update({ lastBackupAt: Date.now() })
      setDone(true)
    } catch (e) {
      console.error(e)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} title={t('backup.exportTitle')} onClose={close}
      footer={done ? <Button variant="primary" onClick={close}>{t('common.close')}</Button> : (
        <>
          <Button onClick={close}>{t('common.cancel')}</Button>
          <Button variant="primary" disabled={!valid || busy} onClick={() => void run()}>{busy ? t('common.working') : t('backup.export')}</Button>
        </>
      )}>
      {done ? <p role="status">{t('backup.exportDone')}</p> : (
        <div className="space-y-3">
          <div className="rounded-lg border border-border p-3 text-sm">
            <p className="font-medium">{photos ? t('backup.withPhotos', { count: photoCount }) : t('backup.dataOnly')}</p>
            <p className="text-muted">{photos ? t('backup.withPhotosHelp') : t('backup.dataOnlyHelp')}</p>
            <div className="mt-2">
              {photos
                ? <Button onClick={() => setPhotos(false)}>{t('backup.removePhotos')}</Button>
                : <Button onClick={() => setAskPhotos(true)}>{t('backup.addPhotos')}</Button>}
            </div>
          </div>
          <p className="text-sm text-muted">{t('backup.passwordHelp', { min: MIN_BACKUP_PASSWORD })}</p>
          <label className="label">{t('backup.password')}
            <input type="password" className="input mt-1" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
          </label>
          <label className="label">{t('backup.passwordConfirm')}
            <input type="password" className="input mt-1" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
          </label>
          {pw2 && pw !== pw2 && <p className="text-sm text-alert">{t('backup.passwordMismatch')}</p>}
          {failed && <p role="alert" className="text-alert">{t('backup.exportFailed')}</p>}
        </div>
      )}
      <ConfirmDialog open={askPhotos} title={t('backup.addPhotosTitle')} message={t('backup.addPhotosMsg', { count: photoCount })}
        confirmLabel={t('backup.addPhotosYes')} onCancel={() => setAskPhotos(false)} onConfirm={() => { setPhotos(true); setAskPhotos(false) }} />
    </Modal>
  )
}

export function ImportBackupDialog({ open, onClose, onRestored }: { open: boolean; onClose: () => void; onRestored?: () => Promise<void> | void }) {
  const { t } = useTranslation()
  const locale = LOCALE_TAG[useSettings((s) => s.settings.language)]
  const [file, setFile] = useState<File | null>(null)
  const [pw, setPw] = useState('')
  const [payload, setPayload] = useState<BackupPayload | null>(null)
  const [mode, setMode] = useState<RestoreMode>('merge')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const close = () => {
    setFile(null); setPw(''); setPayload(null); setError(''); onClose()
  }
  const open_ = async () => {
    if (!file) return
    setBusy(true); setError('')
    try {
      setPayload(await readBackup(await readFileBytes(file), pw))
    } catch (e) {
      setError(e instanceof WrongPasswordError ? t('backup.wrongPassword') : e instanceof NewerFileError ? t('app.newerFile') : t('backup.invalidFile'))
    } finally {
      setBusy(false)
    }
  }
  const restore = async () => {
    if (!payload) return
    setBusy(true); setError('')
    try {
      await restoreBackup(db, payload, mode)
    } catch (e) {
      console.error(e)
      return setError(t('backup.restoreFailed'))
    } finally {
      setBusy(false)
    }
    await onRestored?.()
    close()
    location.reload()
  }
  const summary = payload ? summarize(payload) : null
  return (
    <Modal open={open} title={t('backup.importTitle')} onClose={close}
      footer={
        <>
          <Button onClick={close}>{t('common.cancel')}</Button>
          {!payload
            ? <Button variant="primary" disabled={!file || !pw || busy} onClick={() => void open_()}>{busy ? t('common.working') : t('backup.open')}</Button>
            : <Button variant="primary" disabled={busy} onClick={() => void restore()}>{t('backup.restore')}</Button>}
        </>
      }>
      {!summary ? (
        <div className="space-y-3">
          <label className="label">{t('backup.file')}
            <input type="file" accept=".rtbk,application/octet-stream" className="input mt-1 py-2" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <label className="label">{t('backup.password')}
            <input type="password" className="input mt-1" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
          </label>
          {error && <p role="alert" className="text-alert">{error}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <p>{t('backup.createdAt', { date: new Date(summary.createdAt).toLocaleString(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) })}</p>
          <p className="text-sm text-muted">{payload?.photos === false
            ? t('backup.containsNoPhotos', { jobs: summary.counts.jobs ?? 0, entries: summary.counts.timeEntries ?? 0 })
            : t('backup.contains', { jobs: summary.counts.jobs ?? 0, entries: summary.counts.timeEntries ?? 0, photos: summary.counts.photos ?? 0 })}</p>
          <fieldset className="space-y-2">
            <legend className="label mb-1">{t('backup.mode')}</legend>
            {(['merge', 'replace'] as const).map((m) => (
              <label key={m} className="flex items-start gap-2 rounded-lg border border-border p-3">
                <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} className="mt-1" />
                <span><b>{t(`backup.${m}`)}</b><br /><span className="text-sm text-muted">{t(`backup.${m}Help`)}</span></span>
              </label>
            ))}
          </fieldset>
          {error && <p role="alert" className="text-alert">{error}</p>}
        </div>
      )}
    </Modal>
  )
}
