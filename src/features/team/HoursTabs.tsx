import { SlidingMark } from '../../ui/Moving'
import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'

/** The lead's two looks at the hours: one person, or the whole team (1.42). */
export function HoursTabs() {
  const { t } = useTranslation()
  const tab = ({ isActive }: { isActive: boolean }) =>
    `relative min-h-11 inline-flex flex-1 items-center justify-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors ${
      isActive ? 'text-text' : 'text-muted hover:text-text'
    }`
  return (
    <nav aria-label={t('nav.timesheet')} className="relative flex gap-1 rounded-lg border border-border bg-surface p-1 sm:inline-flex">
      <SlidingMark id="hours" className="rounded-md bg-surface-2 shadow-panel ring-1 ring-border" />
      <NavLink to="/admin/timesheet" end className={tab}>{t('timesheet.person')}</NavLink>
      <NavLink to="/admin/timesheet/team" className={tab}>{t('team.title')}</NavLink>
    </nav>
  )
}
