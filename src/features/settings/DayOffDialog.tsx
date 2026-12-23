import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import type { WorkSchedule } from '../../domain/types'
import { dayOffEffect } from '../../domain/worktime'
import { formatHours } from '../../domain/time'
import { useFormat } from '../../ui/hooks'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'

/** Why is this a day off? (1.58, Joker): PTO with one tap, or anything typed. It can be left empty. */
export function DayOffDialog({ day, label, reason, schedule, onSave, onClose }: { day: string; label: string; reason: string; schedule: WorkSchedule; onSave: (reason: string) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  const [text, setText] = useState(reason)
  const isNew = !schedule.holidays?.includes(day)
  // Time already punched that day stops counting: said before it is added, not found out later.
  const lost = useLiveQuery(async () => (isNew ? dayOffEffect(await db.timeEntries.toArray(), day, Date.now(), schedule).ms : 0), [day, isNew, schedule]) ?? 0
  return (
    <Modal open top title={t('schedule.whyTitle')} onClose={onClose} footer={<>
      <Button onClick={onClose}>{t('common.cancel')}</Button>
      <Button mutates variant="primary" type="submit" form="day-off">{t('common.save')}</Button>
    </>}>
      <form id="day-off" className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSave(text.trim()) }}>
        <p className="font-semibold first-letter:uppercase">{label}</p>
        <div className="flex items-end gap-2">
          <label className="label min-w-0 grow">{t('schedule.reason')}
            <input className="input mt-1" maxLength={60} autoComplete="off" enterKeyHint="done" placeholder={t('schedule.reasonHint')} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <Button aria-pressed={text.trim() === 'PTO'} onClick={() => setText('PTO')}>PTO</Button>
        </div>
        {lost > 0 && <p role="alert" className="notice notice-warn text-sm">{t('schedule.dayHasTime', { hours: formatHours(lost, f.locale) })}</p>}
      </form>
    </Modal>
  )
}
