import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { orderFollowers, setJobOrder } from '../../data/jobSet'
import type { Job } from '../../domain/types'
import { WO_PREFIX, isWorkOrderDigits, woDigits, woExtraDigits } from '../../domain/workOrder'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { PlusIcon } from '../../ui/icons'
import { useNames } from '../../ui/useNames'

/** The 6 digits of the work order, with the WO- already written. */
export function OrderInput({ value, onChange, label, help }: { value: string; onChange: (digits: string) => void; label: string; help: string }) {
  const { t } = useTranslation()
  /** Digits typed past the 6: said out loud instead of dropped in silence. */
  const [extra, setExtra] = useState('')
  const helpId = useId()
  return (
    <label className="label block">{label}
      <span className="mt-1 flex items-stretch">
        <span aria-hidden className="input flex w-auto items-center rounded-r-none border-r-0 bg-surface-3 font-mono font-bold">{WO_PREFIX}</span>
        <input className="input rounded-l-none font-mono tracking-widest" inputMode="numeric" autoComplete="off" placeholder="123456"
          value={value} onChange={(e) => { onChange(woDigits(e.target.value)); setExtra(woExtraDigits(e.target.value)) }} aria-describedby={help ? helpId : undefined} />
      </span>
      {extra && <span role="alert" className="mt-1 block text-sm font-normal text-alert">{t('jobs.orderExtra', { digits: extra })}</span>}
      {help && <span id={helpId} className="mt-1 block text-xs font-normal text-muted">{help}</span>}
    </label>
  )
}

/** Which other jobs get the order too: the ones written down together with this one. */
export function OrderFollowers({ job }: { job: Job }) {
  const { t } = useTranslation()
  const names = useNames()
  const others = useLiveQuery(() => orderFollowers(db, job), [job.id, job.setId, job.orderNumber])
  if (!others?.length) return null
  return <p className="text-sm text-muted" data-testid="order-followers">{t('jobs.orderAlso', { jobs: others.map((j) => names.jobTitle(j)).join('; ') })}</p>
}

/** For a job started before its work order was known (1.43): "Sin número de orden" and a button to write it, right there. */
export function AddOrder({ job, className = '' }: { job: Job; className?: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [digits, setDigits] = useState('')
  const [error, setError] = useState('')
  const close = () => { setOpen(false); setDigits(''); setError('') }
  const save = async () => {
    if (!isWorkOrderDigits(digits)) return setError(t('jobs.orderFormat'))
    await setJobOrder(db, job.id, `${WO_PREFIX}${digits}`)
    close()
  }
  if (job.orderNumber && !open) return null
  return (
    <>
      <Button mutates icon={PlusIcon} className={className} onClick={() => setOpen(true)}>{t('jobs.addOrder')}</Button>
      <Modal sheet open={open} title={t('jobs.addOrder')} onClose={close}
        footer={<>
          <Button onClick={close}>{t('common.cancel')}</Button>
          <Button variant="primary" mutates onClick={() => void save()}>{t('common.save')}</Button>
        </>}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save() }}>
          <OrderInput label={t('jobs.orderNumber')} help={t('jobs.orderHelp')} value={digits} onChange={(d) => { setDigits(d); setError('') }} />
          <OrderFollowers job={job} />
          {error && <p role="alert" className="text-alert">{error}</p>}
        </form>
      </Modal>
    </>
  )
}
