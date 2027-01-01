import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isFinished } from '../../data/sendState'
import { matchesSearch } from '../../domain/names'
import type { Job } from '../../domain/types'
import { Modal } from '../../ui/Modal'
import { Button } from '../../ui/Button'
import { SearchIcon } from '../../ui/icons'
import { useNames } from '../../ui/useNames'

/** Find a job by customer, order or model (1.57, Joker): the list narrows while typing, and touching one opens it. No time moves. */
export function JobSearch({ cards, workingOn, onPick, onClose }: { cards: Job[][]; /** The job their time runs on. */ workingOn?: string; onPick: (sides: Job[], side?: Job) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const names = useNames()
  const [text, setText] = useState('')
  const about = (j: Job) => [j.orderNumber, names.customer(j.customerId), names.jobType(j.jobTypeId), names.model(j.modelId)]
  const found = cards.filter((c) => matchesSearch(text, c.flatMap(about)))
  // With several kinds of piece, the one that was looked for ("spindle", its model), when it is only one.
  const open = (c: Job[]) => {
    const sides = c.filter((j) => matchesSearch(text, about(j)))
    onPick(c, sides.length === 1 ? sides[0] : undefined)
  }
  return (
    <Modal open top title={t('quick.search')} onClose={onClose} footer={<Button big onClick={onClose}>{t('common.close')}</Button>}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (text.trim() && found[0]) open(found[0]) }}>
        <div className="relative">
          <SearchIcon size={20} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" enterKeyHint="search" autoComplete="off" className="input pl-10" value={text} onChange={(e) => setText(e.target.value)}
            aria-label={t('quick.searchLabel')} placeholder={t('quick.searchLabel')} />
        </div>
        {found.length ? (
          <ul className="cascade divide-y divide-border overflow-hidden rounded-xl border border-border" data-testid="search-results">
            {found.map((c) => {
              const job = c[0]!
              const note = c.some((j) => j.id === workingOn) ? t('myTime.working') : c.every(isFinished) ? t('quick.toSendTitle') : ''
              return (
                <li key={job.id}>
                  <button type="button" onClick={() => open(c)} className="block min-h-14 w-full px-4 py-3 text-left hover:bg-surface-3">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className={job.orderNumber ? 'font-mono text-lg font-bold tracking-tight' : 'text-muted'}>{job.orderNumber || t('jobs.noOrder')}</span>
                      {note && <span className={`text-right text-sm font-semibold ${c.some((j) => j.id === workingOn) ? 'text-ok' : 'text-muted'}`}>{note}</span>}
                    </span>
                    <span className={`block break-words font-semibold leading-snug ${job.customerId ? '' : 'text-muted'}`}>{names.customer(job.customerId) || t('jobs.noCustomer')}</span>
                    {c.map((j) => <span key={j.id} className="block break-words text-sm text-muted">{names.jobTitle(j)}</span>)}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : <p role="status" className="py-6 text-center text-muted">{t('quick.searchNone')}</p>}
      </form>
    </Modal>
  )
}
