import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ImportedSpindle, SpindleImport as Parsed } from '../../domain/torqueImport'
import { formatReading, TORQUE_VALUE_KEYS } from '../../domain/torque'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { useFormat } from '../../ui/hooks'
import { DownloadIcon, SpreadsheetIcon } from '../../ui/icons'
import { downloadSpindleTemplate, readSpindleFile } from './spindleSheet'

/**
 * "Import from Excel" for spindle readings (1.29): pick an .xlsx or .csv, check what will be added, add it.
 * SNs already in the table are left out unless the user says otherwise.
 */
export function SpindleImport({ existing, onImport }: { existing: string[]; onImport: (rows: ImportedSpindle[]) => Promise<void> }) {
  const { t } = useTranslation()
  const f = useFormat()
  const input = useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = useState<(Parsed & { file: string }) | null>(null)
  const [skipDup, setSkipDup] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const have = new Set(existing.map((s) => s.trim().toLowerCase()).filter(Boolean))
  const isDup = (r: ImportedSpindle) => !!r.spindle && have.has(r.spindle.trim().toLowerCase())
  const dups = parsed?.rows.filter(isDup) ?? []
  const toAdd = parsed ? parsed.rows.filter((r) => !(skipDup && isDup(r))) : []

  const pick = async (file?: File) => {
    if (!file) return
    setError('')
    try {
      const p = await readSpindleFile(file)
      setSkipDup(true)
      setParsed({ ...p, file: file.name })
    } catch (e) {
      console.error(e)
      setError(t('torque.import.readFailed'))
    } finally {
      if (input.current) input.current.value = ''
    }
  }
  const confirm = async () => {
    setBusy(true)
    try {
      await onImport(toAdd)
      setParsed(null)
    } catch (e) {
      console.error(e)
      setError(t('torque.error.saveFailed'))
      setParsed(null)
    } finally { setBusy(false) }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-surface-2 p-2 text-sm">
      <span className="text-muted">{t('torque.import.lead')}</span>
      <Button type="button" mutates icon={SpreadsheetIcon} onClick={() => input.current?.click()}>{t('torque.import.button')}</Button>
      <Button type="button" variant="ghost" icon={DownloadIcon} onClick={() => void downloadSpindleTemplate(t)}>{t('torque.import.template')}</Button>
      <input ref={input} type="file" hidden aria-label={t('torque.import.button')} accept=".xlsx,.xls,.ods,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        onChange={(e) => void pick(e.target.files?.[0])} />
      {error && <p className="w-full text-alert" role="alert">{error}</p>}

      <Modal open={!!parsed} wide title={t('torque.import.title')} onClose={() => setParsed(null)}
        footer={<>
          <Button onClick={() => setParsed(null)}>{t('common.cancel')}</Button>
          <Button variant="primary" mutates disabled={busy || !toAdd.length} onClick={() => void confirm()}>{t('torque.import.add', { count: toAdd.length })}</Button>
        </>}>
        {parsed && (
          <div className="space-y-3 text-sm">
            <p><span className="font-mono">{parsed.file}</span> · {t('torque.import.found', { count: parsed.rows.length })}</p>
            {!parsed.headerFound && parsed.rows.length > 0 && <p className="text-warn">{t('torque.import.noHeader')}</p>}
            {!parsed.rows.length && <p className="text-alert" role="alert">{t('torque.import.nothing')}</p>}
            {parsed.skipped.length > 0 && (
              <p className="text-muted">{t('torque.import.skipped', { count: parsed.skipped.length, lines: parsed.skipped.slice(0, 12).map((s) => s.line).join(', ') + (parsed.skipped.length > 12 ? '…' : '') })}</p>
            )}
            {dups.length > 0 && (
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="size-5" checked={skipDup} onChange={(e) => setSkipDup(e.target.checked)} />
                {t('torque.import.skipDup', { count: dups.length, list: dups.slice(0, 8).map((r) => r.spindle).join(', ') + (dups.length > 8 ? '…' : '') })}
              </label>
            )}
            {parsed.rows.length > 0 && (
              <div className="-mx-1 max-h-72 overflow-auto">
                <table className="w-full whitespace-nowrap text-sm [&_td]:px-1.5 [&_th]:px-1.5" aria-label={t('torque.import.preview')}>
                  <thead><tr className="text-left text-muted"><th>{t('torque.spindle')}</th>{TORQUE_VALUE_KEYS.map((k) => <th key={k} className="text-right">{t(`torque.${k}`)}</th>)}<th>{t('torque.okShort')}</th><th>{t('torque.note')}</th></tr></thead>
                  <tbody>
                    {parsed.rows.map((r) => (
                      <tr key={r.line} className={`border-t border-border ${skipDup && isDup(r) ? 'text-muted line-through' : ''}`}>
                        <td className="font-mono font-medium">{r.spindle || '—'}</td>
                        {TORQUE_VALUE_KEYS.map((k) => <td key={k} className="text-right font-mono tabular-nums">{formatReading(r[k], f.locale)}</td>)}
                        <td>{r.ok === false ? '✗' : '✓'}</td>
                        <td className="whitespace-normal">{r.note ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
