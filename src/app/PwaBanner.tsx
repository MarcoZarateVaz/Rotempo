import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePwa } from '../pwa/usePwa'
import { Button } from '../ui/Button'

/** Update prompt, offline-ready notice, install button and iPhone install guide. */
/** `lift`: above the bar at the bottom of the screen (the mini control, or Save on a form), never over it. */
export function PwaBanner({ lift, over }: { lift?: boolean; /** Also above the refresh button. */ over?: boolean }) {
  const { t } = useTranslation()
  const pwa = usePwa()
  const [iosOpen, setIosOpen] = useState(false)

  return (
    <div className={`fixed inset-x-0 ${lift ? (over ? 'bottom-[8.25rem]' : 'bottom-[4.75rem]') : over ? 'bottom-[3.5rem]' : 'bottom-0'} z-40 flex flex-col items-center gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none`}>
      {pwa.needRefresh && (
        <div role="alert" className="mini-in pointer-events-auto flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3 shadow-lg">
          <span>{t('pwa.updateAvailable')}</span>
          <Button variant="primary" onClick={() => void pwa.applyUpdate()}>{t('pwa.update')}</Button>
          <Button variant="ghost" onClick={pwa.dismissRefresh}>{t('pwa.later')}</Button>
        </div>
      )}
      {pwa.offlineReady && (
        <div role="status" className="mini-in pointer-events-auto flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3 shadow-lg">
          <span>{t('pwa.offlineReady')}</span>
          <Button variant="ghost" onClick={pwa.dismissOfflineReady}>{t('pwa.close')}</Button>
        </div>
      )}
      {pwa.canInstall && (
        <Button variant="primary" className="mini-in pointer-events-auto shadow-lg" onClick={() => void pwa.install()}>
          {t('pwa.install')}
        </Button>
      )}
      {pwa.showIosGuide && !iosOpen && (
        <Button className="mini-in pointer-events-auto shadow-lg" onClick={() => setIosOpen(true)}>{t('pwa.install')}</Button>
      )}
      {iosOpen && (
        <div role="dialog" aria-label={t('pwa.iosTitle')} className="mini-in pointer-events-auto max-w-sm rounded-xl border border-border bg-surface-2 p-4 shadow-lg">
          <h2 className="font-semibold">{t('pwa.iosTitle')}</h2>
          <p className="mt-1 text-sm text-muted">{t('pwa.iosSteps')}</p>
          <Button className="mt-3" onClick={() => setIosOpen(false)}>{t('pwa.close')}</Button>
        </div>
      )}
    </div>
  )
}
