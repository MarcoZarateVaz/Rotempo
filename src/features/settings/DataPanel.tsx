import { useState } from 'react'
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
  const synced = useSettings((s) => !!s.settings.syncOn)
  const [confirm, setConfirm] = useState<null | 'demo' | 'erase'>(null)
  return (
    <section className="card space-y-3" aria-labelledby="data-h">
      <h2 id="data-h" className="font-semibold">{t('data.title')}</h2>
      <div className="rounded-lg border border-border p-3">
        <p className="font-medium">{t('samples.title')}</p>
        <p className="mt-1 text-sm text-muted">{t('samples.settingsHelp')}</p>
        <Link to="/admin/settings/pdf-samples" className={`mt-2 ${buttonBase} ${buttonSize(false)} ${buttonVariants.secondary}`}><SampleIcon size={18} />{t('samples.open')}</Link>
      </div>
      {/* Starting over also undoes who this phone is, which is given on the server (1.66). */}
      {synced ? <p className="text-sm text-muted">{t('data.synced')}</p> : <div className="flex flex-wrap gap-2">
        <Button onClick={() => setConfirm('demo')}>{t('data.loadDemo')}</Button>
        <Button className="!border-alert !text-alert" onClick={() => setConfirm('erase')}>{t('data.eraseAll')}</Button>
      </div>}

      <ConfirmDialog open={confirm === 'demo'} title={t('data.loadDemo')} message={t('data.confirmDemo')} danger
        typeToConfirm={t('common.demoWord')} confirmLabel={t('data.loadDemo')} onCancel={() => setConfirm(null)}
        onConfirm={async () => { await loadDemoData(db); location.reload() }} />
      <ConfirmDialog open={confirm === 'erase'} title={t('data.eraseAll')} message={t('data.confirmErase')} danger
        typeToConfirm={t('common.eraseWord')} confirmLabel={t('data.eraseAll')} onCancel={() => setConfirm(null)}
        onConfirm={async () => { await eraseAllData(db); location.reload() }} />
    </section>
  )
}
