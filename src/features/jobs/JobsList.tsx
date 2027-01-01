import { SlidingMark } from '../../ui/Moving'
import { useMemo, useState, type ReactNode } from 'react'
import { Button, buttonBase, buttonSize, buttonVariants } from '../../ui/Button'
import { FilterIcon, PlusIcon, SearchIcon, TrashIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import type { Job, JobStage, JobStatus } from '../../domain/types'
import { formatHours } from '../../domain/time'
import { effectiveMs } from '../../domain/worktime'
import { useNames } from '../../ui/useNames'
import { useFormat } from '../../ui/hooks'
import { STATUSES } from './JobForm'
import { StatusBadge } from '../../ui/StatusBadge'
import { useSettings } from '../../stores/settingsStore'
import { Modal } from '../../ui/Modal'
import { WeekdayHint } from '../../ui/WeekdayHint'
import { ImportJobButton } from './ShareJob'
import { isFinished, useUnsent } from '../../data/sendState'
import { useSync } from '../../data/sync'
import { useDevice } from '../../ui/useDevice'
import { cardKey, cardStatus, orderCards } from '../../domain/orderCards'
import { DeletedNotice } from '../sync/DeletedByTech'
import { WorkingNow } from '../sync/WorkingNow'
import { WhoAmI } from '../sync/WhoAmI'
import { HelpChip } from '../../ui/HelpChip'
import { jobHelp } from '../../domain/help'

/** Whose job it is: of the team that was helped, if it was help. */
const ownerTeam = (jobs: Job[]) => jobs.flatMap((j) => Object.values(j.sources ?? {}).flatMap((s) => s.help?.to ?? s.team ?? []))[0] ?? ''

/** Of who sent it, which only the manager's phone knows, and the one they help. */
const teamsOf = (j: Job) => Object.values(j.sources ?? {}).flatMap((s) => [s.team ?? [], s.help?.to ?? []].flat())

/**
 * Every job, with search (customer, order, model, serial, notes). What is looked for all day is a chip away (open, finished,
 * in the warehouse); the kind of piece, the exact status and the dates are behind the filter button (1.50).
 */
export function JobsList() {
  const { t } = useTranslation()
  const names = useNames()
  const f = useFormat()
  const schedule = useSettings((s) => s.settings.workSchedule)
  const { tech } = useDevice()
  const unsent = useUnsent()
  const { allTeams, teams: shop = [] } = useSync()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'' | 'open' | JobStatus>('open')
  const [typeId, setTypeId] = useState('')
  const [team, setTeam] = useState('')
  const [filters, setFilters] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const data = useLiveQuery(async () => {
    const all = await db.jobs.toArray(), jobs = all.filter((j) => !j.deletedAt)
    return {
      jobs, trashed: all.length - jobs.length,
      entries: await db.timeEntries.toArray(),
      items: await db.jobItems.toArray(),
      people: await db.people.toArray(),
      stages: (await db.jobStages.toArray()).filter((s) => !s.deletedAt).sort((a, b) => a.order - b.order)
        .reduce((m, s) => m.set(s.jobId, [...(m.get(s.jobId) ?? []), s]), new Map<string, JobStage[]>()),
    }
  }, [])

  const { rows, open } = useMemo(() => {
    if (!data) return { rows: [], open: 0 }
    // One card per work order (1.43): a card with several kinds of piece counts as open until all of them are finished.
    const cards = new Map(orderCards(data.jobs).map((c) => [cardKey(c[0]!), c]))
    const sidesOf = (j: Job) => cards.get(cardKey(j)) ?? [j]
    const statusOf = (j: Job) => cardStatus(sidesOf(j))
    // A technician's finished job stays with the open ones until it is sent to the lead (1.42, Joker).
    const toSend = (j: Job) => tech && isFinished({ status: statusOf(j) }) && sidesOf(j).some((s) => unsent.has(s.id))
    const needle = q.trim().toLowerCase()
    const workBy = new Map<string, number>()
    const now = Date.now()
    // Who worked on each job (1.40, Joker): a small detail on the card, in the order they first punched in.
    const personName = new Map(data.people.map((p) => [p.id, p.name]))
    const crewBy = new Map<string, Set<string>>()
    for (const e of [...data.entries].sort((a, b) => a.startAt - b.startAt)) {
      if (e.deletedAt || e.kind !== 'work') continue
      workBy.set(e.jobId, (workBy.get(e.jobId) ?? 0) + effectiveMs(e, now, schedule))
      const name = e.personId && personName.get(e.personId)
      if (name) crewBy.set(e.jobId, (crewBy.get(e.jobId) ?? new Set()).add(name))
    }
    const isOpen = (j: Job) => !isFinished({ status: statusOf(j) }) || toSend(j)
    const found = data.jobs
      .filter((j) => !status || (status === 'open' ? isOpen(j) : statusOf(j) === status))
      .filter((j) => !typeId || j.jobTypeId === typeId)
      .filter((j) => !team || teamsOf(j).includes(team))
      .filter((j) => !from || j.receivedAt >= new Date(from).getTime())
      .filter((j) => !to || j.receivedAt <= new Date(to).getTime() + 86_399_999)
      .filter((j) => {
        if (!needle) return true
        const serials = data.items.filter((i) => i.jobId === j.id).map((i) => `${i.serialNumber ?? ''} ${i.position ?? ''}`).join(' ')
        return [names.jobTitle(j), j.orderNumber, names.customer(j.customerId), j.notes, serials].join(' ').toLowerCase().includes(needle)
      })
      .sort((a, b) => Number(toSend(b)) - Number(toSend(a)) || b.receivedAt - a.receivedAt)
    // Finding one kind of piece brings its whole card.
    const rows = [...new Map(found.map((j) => [cardKey(j), sidesOf(j)])).values()].map((sides) => ({
      job: sides.find((j) => !isFinished(j)) ?? sides[0]!, status: cardStatus(sides), toSend: toSend(sides[0]!),
      sides: sides.map((j) => ({ job: j, work: workBy.get(j.id) ?? 0 })),
      work: sides.reduce((a, j) => a + (workBy.get(j.id) ?? 0), 0), crew: [...new Set(sides.flatMap((j) => [...(crewBy.get(j.id) ?? [])]))],
    }))
    return { rows, open: [...cards.values()].filter((c) => isOpen(c[0]!) && (!team || c.some((j) => teamsOf(j).includes(team)))).length }
  }, [data, q, status, typeId, team, from, to, names, schedule, tech, unsent])

  /** Where an unfinished job is (1.66, Joker): the stages started, or the one that comes next. Nothing before it starts. */
  const stageOf = (j: Job) => {
    if (isFinished(j) || j.timingMode !== 'stages') return ''
    const own = data?.stages.get(j.id) ?? []
    const active = own.filter((s) => s.status === 'active'), next = own.find((s) => s.status === 'pending')
    if (active.length) return active.map((s) => names.stage(s.stageTemplateId)).join(', ')
    return next && own.some((s) => s.status === 'done') ? t('jobs.nextStage', { stage: names.stage(next.stageTemplateId) }) : ''
  }
  // The manager's jobs come divided by team (1.67, Joker), with the teams of the server in sight even without jobs.
  // The chosen one stays, also if it has nothing left: its button is how the filter is taken off.
  const teams = allTeams || team ? [...new Set([...shop.map((x) => x.name), ...(data?.jobs.flatMap(teamsOf) ?? []), team])].filter(Boolean).sort() : []
  const sections = teams.length
    ? [...(team ? [team] : [...teams, ''])].map((name) => ({ name, rows: team ? rows : rows.filter((r) => ownerTeam(r.sides.map((s) => s.job)) === name) })).filter((x) => x.rows.length)
    : [{ name: undefined, rows }]
  const chips = [['open', `${t('jobs.openOnly')} ${open}`], ['done', t('jobs.chipDone')], ['shipped', t('jobs.chipShipped')], ['', t('common.all')]] as const
  // How many choices of the filter window are on (a status that has its own chip is not one of them).
  const extra = [typeId, from, to, chips.some(([k]) => k === status) ? '' : status].filter(Boolean).length
  const clear = () => { setTypeId(''); setFrom(''); setTo(''); if (!chips.some(([k]) => k === status)) setStatus('open') }

  const leadsOf = (name: string) => shop.find((x) => x.name.toLowerCase() === name.toLowerCase())?.leads ?? []

  return (
    <div className="space-y-3">
      {!tech && <WhoAmI />}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-bold tracking-tight">{t('nav.jobs')}</h1>
        <ImportJobButton />
        <Link to="/admin/jobs/new" aria-label={t('jobs.new')} className={`${buttonBase} ${buttonSize()} ${buttonVariants.primary} max-[389px]:!px-3`}><PlusIcon size={18} />{t('myTime.new')}</Link>
      </div>
      {!tech && data && <DeletedNotice jobs={data.jobs} />}
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon size={20} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" className="input min-h-12 !pl-10" aria-label={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('jobs.searchHint')} />
        </div>
        <Button className={`relative min-h-12 px-3.5 ${extra ? '!border-accent' : ''}`} icon={FilterIcon} onClick={() => setFilters(true)} aria-label={extra ? `${t('jobs.filters')} (${extra})` : t('jobs.filters')} title={t('jobs.filters')}>
          {extra > 0 && <span aria-hidden className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-on-accent">{extra}</span>}
        </Button>
      </div>
      {teams.length > 0 && (
        <div role="group" aria-label={t('jobs.team')} className="pills">
          <SlidingMark id="job-team" className="rounded-full bg-text" />
          {['', ...teams].map((x) => (
            <button key={x} type="button" aria-pressed={team === x} onClick={() => setTeam(x)}
              className="pill">{x || t('sync.every')}</button>
          ))}
        </div>
      )}
      <div role="group" aria-label={t('jobs.status')} className="pills">
        <SlidingMark id="job-status" className="rounded-full bg-text" />
        {chips.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)}
            className="pill">{label}</button>
        ))}
      </div>
      <Modal sheet open={filters} title={t('jobs.filters')} onClose={() => setFilters(false)}
        footer={<>
          <Button disabled={!extra} onClick={clear}>{t('jobs.filtersClear')}</Button>
          <Button variant="primary" onClick={() => setFilters(false)}>{t('jobs.filtersShow', { count: rows.length })}</Button>
        </>}>
        <div className="grid gap-3">
          <label className="label">{t('jobs.type')}
            <select className="input mt-1" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
              <option value="">{t('common.all')}</option>
              {names.data?.jobTypes.filter((x) => !x.deletedAt).map((x) => <option key={x.id} value={x.id}>{names.jobType(x.id)}</option>)}
            </select>
          </label>
          <label className="label">{t('jobs.status')}
            <select className="input mt-1" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="">{t('common.all')}</option>
              <option value="open">{t('jobs.openOnly')}</option>
              {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
            </select>
          </label>
          <p className="text-sm font-semibold">{t('jobs.receivedAt')}</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="label">{t('common.from')}<input type="date" className="input mt-1" value={from} onChange={(e) => setFrom(e.target.value)} />
              <WeekdayHint value={from} /></label>
            <label className="label">{t('common.to')}<input type="date" className="input mt-1" value={to} onChange={(e) => setTo(e.target.value)} />
              <WeekdayHint value={to} /></label>
          </div>
        </div>
      </Modal>
      <p className="sr-only" aria-live="polite">{t('jobs.count', { count: rows.length })}</p>
      {data && !rows.length && (
        <div className="card space-y-2 text-muted">
          <p>{q.trim() || extra || team ? t('jobs.nothingFound') : t('jobs.nothingHere')}</p>
          {/* Looking for something old with "Open" on: one tap widens the search. */}
          {status !== '' && (q.trim() || extra > 0) && <Button onClick={() => setStatus('')}>{t('jobs.searchAll')}</Button>}
        </div>
      )}
      {sections.map(({ name, rows }) => (
      <section key={name ?? 'all'} className="space-y-2" aria-label={name === undefined ? undefined : name || t('sync.noTeam')}>
      {name !== undefined && (
        <h2 className="flex items-baseline gap-2 border-b border-border pb-1 pt-2" data-testid="team-heading">
          <span className="min-w-0 break-words inline-block text-lg font-bold first-letter:uppercase">{name || t('sync.noTeam')}</span>
          {!!leadsOf(name).length && <span className="min-w-0 break-words text-sm text-muted">{t('sync.lead', { name: leadsOf(name).join(', ') })}</span>}
          <span className="ml-auto shrink-0 text-sm tabular-nums text-muted">{t('jobs.count', { count: rows.length })}</span>
        </h2>
      )}
      <ul className="cascade space-y-2">
        {rows.map(({ job, sides, status, toSend, work, crew }) => (
          <li key={job.id}>
            {/* Customer and work order come first: the same models show up in many jobs, so those two tell
                them apart. Nothing is cut off; long names wrap onto the next line on a phone. */}
            <Card to={sides.length > 1 ? undefined : `/admin/jobs/${job.id}`}>
              <p className={`break-words text-lg font-bold leading-snug ${job.customerId ? '' : 'text-muted'}`} data-testid="job-card-customer">
                {names.customer(job.customerId) || t('jobs.noCustomer')}
              </p>
              {/* The order is always short, so how the job stands fits beside it and never lands in the middle of a long name. */}
              <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="break-words font-semibold" data-testid="job-card-order">
                  {job.orderNumber ? <span className="font-mono">{job.orderNumber}</span> : <span className="font-normal text-muted">{t('jobs.noOrder')}</span>}
                </p>
                <span className="flex flex-wrap items-center gap-1">
                  {toSend && <span className="chip chip-warn text-xs">{t('jobShare.unsent')}</span>}
                  {/* Under the heading of its team the name is only read aloud. */}
                  {[...new Set(sides.flatMap((s) => Object.values(s.job.sources ?? {}).flatMap((x) => x.team ?? [])))].map((x) => <span key={x} className={x === name ? 'sr-only' : 'chip chip-neutral text-xs'} data-testid="job-card-team">{x}</span>)}
                  <StatusBadge job={{ ...job, status }} />
                </span>
              </div>
              {sides.length > 1 ? (
                <ul aria-label={t('sides.title')} className="mt-2 divide-y divide-border border-y border-border">
                  {sides.map(({ job: j, work: ms }) => (
                    <li key={j.id}>
                      <Link to={`/admin/jobs/${j.id}`} className="-mx-2 flex min-h-12 items-center justify-between gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-3">
                        <span className="min-w-0 break-words"><span className="font-semibold" data-testid="job-card-title">{names.jobTitle(j)}</span>{j.isRework ? ` · ${t('jobs.reworkTag')}` : ''}
                          <span className="block text-sm text-muted">{j.status === 'received' && !stageOf(j) ? t('sides.notStarted') : t(`status.${j.status}`)}{stageOf(j) && ` · ${stageOf(j)}`}</span></span>
                        <span className="shrink-0 tabular-nums">{formatHours(ms, f.locale)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              {[...new Map(sides.flatMap((s) => jobHelp(s.job)).map((h) => [`${h.from}|${h.to}`, h]))].map(([k, h]) => <p key={k} className="mt-1"><HelpChip help={h} /></p>)}
              {sides.length === 1 && stageOf(job) && <p className="mt-1 break-words text-sm" data-testid="job-card-stage"><span className="text-muted">{t('punch.stage')}: </span><b className="font-semibold">{stageOf(job)}</b></p>}
              {!tech && <WorkingNow jobs={sides.map((s) => s.job)} />}
              {/* The piece, and under it who worked on it, with the time at the end. When it arrived is on the job's page. */}
              {sides.length < 2 && <p className="mt-1 break-words text-sm text-muted"><span data-testid="job-card-title">{names.jobTitle(job)}</span>{job.isRework ? ` · ${t('jobs.reworkTag')}` : ''}</p>}
              <div className={`flex items-end justify-between gap-3 ${sides.length > 1 ? 'mt-1' : ''}`}>
                <p className="min-w-0 break-words text-sm text-muted">
                  {sides.length > 1 && t('sides.total')}
                  {crew.length > 0 && <span className="block" data-testid="job-card-crew"><span className="sr-only">{t('jobs.crew')}: </span>{crew.join(', ')}</span>}
                </p>
                <span className="shrink-0 font-semibold tabular-nums">{formatHours(work, f.locale)}</span>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      </section>
      ))}
      <Link to="/admin/jobs/trash" className="mx-auto flex min-h-11 w-fit items-center gap-2 px-3 text-sm text-muted underline-offset-4 hover:underline"><TrashIcon size={18} aria-hidden />{t('trash.link', { count: data?.trashed ?? 0 })}</Link>
    </div>
  )
}

/** The whole card is the link, except when each of its sides has its own. */
function Card({ to, children }: { to?: string; children: ReactNode }) {
  return to ? <Link to={to} className="card block hover:border-steel" data-testid="job-card">{children}</Link>
    : <div className="card block" data-testid="job-card">{children}</div>
}
