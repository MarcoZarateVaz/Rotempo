import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'

/**
 * 1.40 (S7): Summary, Shop health and Averages are one section, "Shop health", with three tabs.
 * The pages stay where they were (/admin, /admin/health, /admin/stats), so old links still open.
 */
export function ShopTabs() {
  const { t } = useTranslation()
  const tab = ({ isActive }: { isActive: boolean }) =>
    `min-h-11 inline-flex flex-1 items-center justify-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors ${
      isActive ? 'bg-surface-2 text-text shadow-panel ring-1 ring-border' : 'text-muted hover:text-text'
    }`
  return (
    <nav aria-label={t('nav.health')} className="flex gap-1 rounded-lg border border-border bg-surface p-1 sm:inline-flex">
      <NavLink to="/admin" end className={tab}>{t('shop.summary')}</NavLink>
      <NavLink to="/admin/health" className={tab}>{t('shop.health')}</NavLink>
      <NavLink to="/admin/stats" className={tab}>{t('nav.stats')}</NavLink>
    </nav>
  )
}
