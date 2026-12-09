import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { useNames } from '../../ui/useNames'

/** Picks why a job goes on hold (non-working reasons such as meals are left out: the schedule handles them). */
export function PauseDialog({ open, onClose, onPause }: { open: boolean; onClose: () => void; onPause: (reasonId: string, note?: string) => void }) {
  const { t } = useTranslation()
  const names = useNames()
  const reasons = useLiveQuery(async () => (await db.pauseReasons.orderBy('order').toArray()).filter((r) => r.active && !r.deletedAt && r.category !== 'nonWorking'), [])
  const [note, setNote] = useState('')
  return (
    <Modal open={open} title={t('punch.waitReason')} onClose={onClose} footer={<Button big onClick={onClose}>{t('common.cancel')}</Button>}>
      <div className="grid gap-3">
        {reasons?.map((r) => (
          <Button key={r.id} big onClick={() => { onPause(r.id, note || undefined); setNote('') }}>
            {names.reason(r.id)}
          </Button>
        ))}
        <label className="label">{t('timer.pauseNote')}
          <input className="input mt-1" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
    </Modal>
  )
}
