import { useState } from 'react'
import { useLock } from '../../stores/lockStore'
import { PinCheckDialog } from '../lock/PinCheckDialog'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { Button, buttonBase, buttonSize, buttonVariants } from '../../ui/Button'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { eraseAllData } from '../../data/maintenance'
import { loadDemoData } from '../../data/demo'
import { db } from '../../data/db'
import { Link } from 'react-router'
import { SampleIcon } from '../../ui/icons'

export function DataPanel() {
  const { t } = useTranslation()
  const { settings, update } = useSettings()
  const [confirm, setConfirm] = useState<null | 'company' | 'personal' | 'demo' | 'erase'>(null)
  const company = settings.dataMode === 'company'
  const hasPin = useLock((s) => s.hasPin)
  // Leaving presentation mode needs the PIN so a visitor can't switch editing back on.
  const [exiting, setExiting] = useState(false)
  const togglePresentation = (on: boolean) => {
    if (on || !hasPin) return void update({ presentationMode: on })
    setExiting(true)
  }
  return (
    <section className="card space-y-3" aria-labelledby="data-h">
      <h2 id="data-h" className="font-semibold">{t('data.title')}</h2>
      {/* 1.40: every phone uses everything (photos, parts, serials). The Personal mode only shows on older phones still in it, to leave it. */}
      {!company && <div className="rounded-lg border border-border p-3">
        <p className="font-medium">{t('data.mode')}: {company ? t('data.company') : t('data.personal')}</p>
        <p className="mt-1 text-sm text-muted">{company ? t('data.companyHelp') : t('data.personalHelp')}</p>
        <Button className="mt-2" onClick={() => setConfirm(company ? 'personal' : 'company')}>
          {company ? t('data.switchToPersonal') : t('data.switchToCompany')}
        </Button>
      </div>}
      {/* Presentation mode was never used (2026-12): the switch only shows while it is on, to turn it off. */}
      {settings.presentationMode && <label className="flex min-h-11 items-center justify-between gap-3">
        <span>{t('data.presentation')}<br /><span className="text-sm text-muted">{t('data.presentationHelp')}</span></span>
        <input type="checkbox" className="h-6 w-6" checked={settings.presentationMode} onChange={(e) => togglePresentation(e.target.checked)} />
      </label>}
      <div className="rounded-lg border border-border p-3">
        <p className="font-medium">{t('samples.title')}</p>
        <p className="mt-1 text-sm text-muted">{t('samples.settingsHelp')}</p>
        <Link to="/admin/settings/pdf-samples" className={`mt-2 ${buttonBase} ${buttonSize(false)} ${buttonVariants.secondary}`}><SampleIcon size={18} />{t('samples.open')}</Link>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setConfirm('demo')}>{t('data.loadDemo')}</Button>
        <Button className="!border-alert !text-alert" onClick={() => setConfirm('erase')}>{t('data.eraseAll')}</Button>
      </div>

      <PinCheckDialog open={exiting} title={t('data.exitPresentation')} onCancel={() => setExiting(false)} onOk={() => { setExiting(false); void update({ presentationMode: false }) }} />
      <ConfirmDialog open={confirm === 'company'} title={t('data.switchToCompany')} message={t('data.confirmCompany')}
        confirmLabel={t('common.confirm')} onCancel={() => setConfirm(null)}
        onConfirm={() => { void update({ dataMode: 'company' }); setConfirm(null) }} />
      <ConfirmDialog open={confirm === 'personal'} title={t('data.switchToPersonal')} message={t('data.confirmPersonal')}
        confirmLabel={t('common.confirm')} onCancel={() => setConfirm(null)}
        onConfirm={() => { void update({ dataMode: 'personal' }); setConfirm(null) }} />
      <ConfirmDialog open={confirm === 'demo'} title={t('data.loadDemo')} message={t('data.confirmDemo')} danger
        typeToConfirm={t('common.demoWord')} confirmLabel={t('data.loadDemo')} onCancel={() => setConfirm(null)}
        onConfirm={async () => { await loadDemoData(db); location.reload() }} />
      <ConfirmDialog open={confirm === 'erase'} title={t('data.eraseAll')} message={t('data.confirmErase')} danger
        typeToConfirm={t('common.eraseWord')} confirmLabel={t('data.eraseAll')} onCancel={() => setConfirm(null)}
        onConfirm={async () => { await eraseAllData(db); location.reload() }} />
    </section>
  )
}
