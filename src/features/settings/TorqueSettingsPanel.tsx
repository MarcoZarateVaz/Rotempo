import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { MAX_TORQUE_PRESETS, TORQUE_TARGET_PRESETS, addPreset, parseReading } from '../../domain/torque'
import { Button } from '../../ui/Button'
import { XIcon } from '../../ui/icons'
import { useFormat } from '../../ui/hooks'

/** The quick test-torque buttons for heads (lb·ft): add, remove, back to 10, 16 and 25. */
export function TorqueSettingsPanel() {
  const { t } = useTranslation()
  const f = useFormat()
  const { settings, update } = useSettings()
  const list = settings.torqueTargets ?? TORQUE_TARGET_PRESETS
  const [draft, setDraft] = useState('')
  const add = () => {
    const next = addPreset(list, parseReading(draft))
    if (next.length !== list.length) void update({ torqueTargets: next })
    setDraft('')
  }
  return (
    <section className="card space-y-3" aria-labelledby="tq-h">
      <h2 id="tq-h" className="font-semibold">{t('torque.settingsTitle')}</h2>
      <p className="text-sm text-muted">{t('torque.settingsHelp')}</p>
      <ul className="flex flex-wrap gap-2" aria-label={t('torque.settingsTitle')}>
        {list.map((v) => (
          <li key={v} className="chip chip-neutral gap-1 font-mono">
            {f.number(v, 3)} {t('torque.unitLbFt')}
            <button type="button" className="ml-1 inline-flex min-h-8 min-w-8 items-center justify-center rounded hover:text-alert" aria-label={t('torque.removePreset', { value: f.number(v, 3) })}
              disabled={settings.presentationMode} onClick={() => void update({ torqueTargets: list.filter((x) => x !== v) })}><XIcon size={14} /></button>
          </li>
        ))}
        {!list.length && <li className="text-sm text-muted">{t('torque.noPresets')}</li>}
      </ul>
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); add() }}>
        <input className="input w-28 font-mono" inputMode="decimal" aria-label={t('torque.newPreset')} placeholder={t('torque.unitLbFt')}
          value={draft} onChange={(e) => setDraft(e.target.value.replace(/[^0-9.,]/g, ''))} disabled={list.length >= MAX_TORQUE_PRESETS} />
        <Button type="submit" mutates disabled={list.length >= MAX_TORQUE_PRESETS}>{t('common.add')}</Button>
        <Button type="button" variant="ghost" mutates onClick={() => void update({ torqueTargets: undefined })}>{t('torque.resetPresets')}</Button>
      </form>
    </section>
  )
}
