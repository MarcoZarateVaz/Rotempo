import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'

const SIZES = [1280, 1920, 2560, 3264, 4096]
const QUALITIES = [0.7, 0.8, 0.85, 0.9, 0.95]

/** Photo compression: enough detail to read laser marks and serial numbers, with an option to keep originals. */
export function PhotoSettingsPanel() {
  const { t } = useTranslation()
  const { settings, update } = useSettings()
  if (settings.dataMode !== 'company') return null
  return (
    <section className="card space-y-3" aria-labelledby="ph-h">
      <h2 id="ph-h" className="font-semibold">{t('photos.settingsTitle')}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="label">{t('photos.maxDim')}
          <select className="input mt-1" value={settings.photoMaxDim} onChange={(e) => void update({ photoMaxDim: Number(e.target.value) })}>
            {SIZES.map((s) => <option key={s} value={s}>{s} px</option>)}
          </select>
        </label>
        <label className="label">{t('photos.quality')}
          <select className="input mt-1" value={settings.photoQuality} onChange={(e) => void update({ photoQuality: Number(e.target.value) })}>
            {QUALITIES.map((q) => <option key={q} value={q}>{Math.round(q * 100)} %</option>)}
          </select>
        </label>
      </div>
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span>{t('photos.keepOriginal')}<br /><span className="text-sm text-muted">{t('photos.keepOriginalHelp')}</span></span>
        <input type="checkbox" className="h-6 w-6" checked={settings.photoKeepOriginal} onChange={(e) => void update({ photoKeepOriginal: e.target.checked })} />
      </label>
      <p className="text-sm text-muted">{t('photos.compressionHelp')}</p>
    </section>
  )
}
