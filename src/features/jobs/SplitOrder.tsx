import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { setJobOrders } from '../../data/jobSet'
import { cardKey } from '../../domain/orderCards'
import type { Job } from '../../domain/types'
import { WO_PREFIX, isWorkOrderDigits, normalizeOrder, orderKey } from '../../domain/workOrder'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { SplitIcon } from '../../ui/icons'
import { useNames } from '../../ui/useNames'
import { OrderInput } from './OrderNumber'

const digitsOf = (order?: string) => { const o = normalizeOrder(order); return o?.startsWith(WO_PREFIX) ? o.slice(WO_PREFIX.length) : '' }

/**
 * One order that turned out to be two or more (1.47, Joker): every kind of piece of the card with its own order
 * number. Whichever gets another one leaves as an order apart, with its time, stages and photos; same number = same card.
 */
export function SplitOrder({ sides, className = '' }: { sides: readonly Job[]; className?: string }) {
  const { t } = useTranslation()
  const names = useNames()
  const [open, setOpen] = useState(false)
  /** Only what was typed: a number nobody touches stays as it is, old spellings included. */
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const inCard = new Set(sides.map((j) => j.id))
  const elsewhere = useLiveQuery(async () => (open ? new Set((await db.jobs.toArray()).filter((j) => !j.deletedAt && !inCard.has(j.id)).map((j) => orderKey(j.orderNumber))) : undefined), [open, [...inCard].join()])
  if (sides.length < 2) return null

  const touched = (j: Job) => typed[j.id] !== undefined && typed[j.id] !== digitsOf(j.orderNumber)
  const orderOf = (j: Job) => (touched(j) ? (typed[j.id] ? `${WO_PREFIX}${typed[j.id]}` : undefined) : j.orderNumber)
  const close = () => { setOpen(false); setTyped({}); setError('') }
  const save = async () => {
    const changed = sides.filter(touched)
    if (changed.some((j) => typed[j.id] && !isWorkOrderDigits(typed[j.id]!))) return setError(t('jobs.orderFormat'))
    await setJobOrders(db, new Map(changed.map((j) => [j.id, orderOf(j)])))
    close()
  }
  /** What saving does to this piece, said before it happens. */
  const outcome = (j: Job) => {
    if (!touched(j) || (typed[j.id] && !isWorkOrderDigits(typed[j.id]!))) return ''
    const order = orderOf(j)
    if (order && elsewhere?.has(orderKey(order))) return t('split.joins', { order })
    // The same rule as the cards (cardKey): same order, or both without one and written down together.
    const mates = sides.filter((x) => x.id !== j.id && cardKey({ ...x, orderNumber: orderOf(x) }) === cardKey({ ...j, orderNumber: order }))
    if (mates.length) return t('split.together', { jobs: mates.map((x) => names.jobTitle(x)).join('; ') })
    return order ? t('split.apart', { order }) : t('split.noOrder')
  }

  return (
    <>
      <Button mutates icon={SplitIcon} className={className} onClick={() => setOpen(true)}>{t('split.title')}</Button>
      <Modal sheet open={open} title={t('split.title')} onClose={close}
        footer={<>
          <Button onClick={close}>{t('common.cancel')}</Button>
          <Button variant="primary" mutates disabled={!sides.some(touched)} onClick={() => void save()}>{t('common.save')}</Button>
        </>}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save() }}>
          <p className="text-sm text-muted">{[names.customer(sides[0]!.customerId), t('split.help')].filter(Boolean).join(' · ')}</p>
          {sides.map((j) => {
            const old = j.orderNumber && !digitsOf(j.orderNumber) ? j.orderNumber : undefined
            return (
              <fieldset key={j.id} data-testid="split-piece" className={`min-w-0 rounded-xl border bg-surface p-3 ${touched(j) ? 'border-accent' : 'border-border'}`}>
                <legend className="sr-only">{names.jobTitle(j)}</legend>
                <p aria-hidden className="mb-1 break-words font-semibold">{names.jobTitle(j)}</p>
                <OrderInput label={t('jobs.orderNumber')} help={old ? t('jobs.orderOld', { order: old }) : ''} value={typed[j.id] ?? digitsOf(j.orderNumber)}
                  onChange={(d) => { setTyped((x) => ({ ...x, [j.id]: d })); setError('') }} />
                <p aria-live="polite" className="mt-2 text-sm empty:mt-0">{outcome(j)}</p>
              </fieldset>
            )
          })}
          <p className="text-sm text-muted">{t('split.keeps')}</p>
          {error && <p role="alert" className="text-alert">{error}</p>}
          <button type="submit" hidden />
        </form>
      </Modal>
    </>
  )
}
