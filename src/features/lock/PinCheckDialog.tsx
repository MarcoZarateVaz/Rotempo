import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import { Modal } from '../../ui/Modal'
import { PinPad } from '../../ui/PinPad'
import { Button } from '../../ui/Button'

/** Asks for the PIN to confirm one sensitive step (same lockout rules as the lock screen). */
export function PinCheckDialog({ open, title, onOk, onCancel }: { open: boolean; title: string; onOk: () => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const submit = async (entered = pin) => {
    if (checking || entered.length < 4) return
    setChecking(true)
    const r = await repos.security.verify(entered)
    setChecking(false)
    setPin('')
    if (r.ok) { setError(''); return onOk() }
    setError(r.lockedUntil && r.lockedUntil > Date.now() ? t('pin.waitSeconds', { count: Math.ceil((r.lockedUntil - Date.now()) / 1000) }) : t('pin.wrong', { count: r.attempts }))
  }
  return (
    <Modal open={open} title={title} onClose={onCancel} footer={<Button onClick={onCancel}>{t('common.cancel')}</Button>}>
      {open && (
        <div className="flex flex-col items-center gap-3">
          <PinPad value={pin} onChange={setPin} onSubmit={(v) => void submit(v)} disabled={checking} label={title} />
          {error && <p role="alert" className="text-alert">{error}</p>}
        </div>
      )}
    </Modal>
  )
}
