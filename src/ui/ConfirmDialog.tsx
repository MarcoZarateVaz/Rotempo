import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from './Modal'
import { Button } from './Button'
import { AlertIcon } from './icons'

interface Props {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  /** Double confirmation: user must type this word. */
  typeToConfirm?: string
  danger?: boolean
}

export function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel, typeToConfirm, danger }: Props) {
  const { t } = useTranslation()
  const [typed, setTyped] = useState('')
  const ok = !typeToConfirm || typed.trim().toUpperCase() === typeToConfirm.toUpperCase()
  const close = () => {
    setTyped('')
    onCancel()
  }
  return (
    <Modal
      open={open}
      title={title}
      onClose={close}
      footer={
        <>
          <Button onClick={close}>{t('common.cancel')}</Button>
          <Button
            variant="primary"
            className={danger ? '!bg-alert !text-white' : ''}
            disabled={!ok}
            onClick={() => {
              setTyped('')
              onConfirm()
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="flex gap-2">{danger && <AlertIcon className="shrink-0 text-alert" />} {message}</p>
      {typeToConfirm && (
        <label className="mt-4 block text-sm">
          {t('common.typeToConfirm', { word: typeToConfirm })}
          <input className="input mt-1" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </label>
      )}
    </Modal>
  )
}
