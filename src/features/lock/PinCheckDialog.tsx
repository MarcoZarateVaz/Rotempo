import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { repos } from '../../data/repositories'
import { Modal } from '../../ui/Modal'
import { PinPad } from '../../ui/PinPad'
import { Button, buttonBase, buttonSize, buttonVariants } from '../../ui/Button'

interface Props {
  open: boolean
  title: string
  /** Shown above the keypad: what happens once the PIN is right. */
  message?: string
  /** Without a PIN set, refuse (and point to Settings) instead of letting any 4 digits through. */
  requirePin?: boolean
  onOk: () => void
  onCancel: () => void
}

/** Asks for the PIN to confirm one sensitive step (same lockout rules as the lock screen). */
export function PinCheckDialog({ open, title, message, requirePin, onOk, onCancel }: Props) {
  const { t } = useTranslation()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const hasPin = useLiveQuery(() => (open ? repos.security.hasPin() : undefined), [open])
  const submit = async (entered = pin) => {
    if (checking || entered.length < 4) return
    setChecking(true)
    const r = await repos.security.verify(entered)
    setChecking(false)
    setPin('')
    if (r.ok) { setError(''); return onOk() }
    setError(r.lockedUntil && r.lockedUntil > Date.now() ? t('pin.waitSeconds', { count: Math.ceil((r.lockedUntil - Date.now()) / 1000) }) : t('pin.wrong', { count: r.attempts }))
  }
  const cancel = () => { setPin(''); setError(''); onCancel() }
  const noPin = requirePin && hasPin === false
  return (
    <Modal open={open} title={title} onClose={cancel} footer={<Button onClick={cancel}>{t('common.cancel')}</Button>}>
      {open && hasPin !== undefined && (
        <div className="flex flex-col items-center gap-3">
          {message && <p className="self-stretch">{message}</p>}
          {noPin ? (
            <>
              <p role="alert" className="self-stretch text-alert">{t('pin.needed')}</p>
              <Link to="/admin/settings/pin" onClick={cancel} className={`${buttonBase} ${buttonSize()} ${buttonVariants.primary}`}>{t('nav.settings')}</Link>
            </>
          ) : (
            <>
              <p className="text-sm text-muted">{t('pin.enter')}</p>
              <PinPad value={pin} onChange={setPin} onSubmit={(v) => void submit(v)} disabled={checking} label={title} />
              {error && <p role="alert" className="text-alert">{error}</p>}
            </>
          )}
        </div>
      )}
    </Modal>
  )
}
