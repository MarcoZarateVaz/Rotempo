import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../stores/settingsStore'
import { MAX_TORQUE_PRESETS, TORQUE_TARGET_PRESETS, addPreset, formatReading, limitsFromSettings, parseReading } from '../../domain/torque'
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

/** Spindle test-machine limits (N·m), as on the machine's Heads parameters screen. */
export function TorqueLimitsPanel() {
  const { t } = useTranslation()
  const f = useFormat()
  const { settings, update } = useSettings()
  const lim = limitsFromSettings(settings)
  const field = (key: 'torqueLimit' | 'torqueDevLimit', label: string, value: number | undefined) => (
    <label className="text-sm"><span className="text-muted">{label} ({t('torque.unit')})</span>
      <input className="input mt-1 w-32 font-mono tabular-nums" inputMode="decimal" autoComplete="off" disabled={settings.presentationMode}
        key={`${key}-${value ?? ''}`} defaultValue={value === undefined ? '' : formatReading(value, f.locale)}
        onBlur={(e) => {
          const shown = value === undefined ? '' : formatReading(value, f.locale)
          const raw = e.target.value.trim()
          if (raw === shown) return // not edited: the stored value stays as it is (no rounding to what is shown)
          const v = raw === '' ? null : parseReading(raw)
          if (v === undefined || (v !== null && (!Number.isFinite(v) || v <= 0))) { e.target.value = shown; return }
          if (v !== (value ?? null)) void update({ [key]: v })
        }} />
    </label>
  )
  return (
    <section className="card space-y-3" aria-labelledby="tql-h">
      <h2 id="tql-h" className="font-semibold">{t('torque.limitsTitle')}</h2>
      <p className="text-sm text-muted">{t('torque.limitsHelp')}</p>
      <div className="flex flex-wrap items-end gap-3">
        {field('torqueLimit', t('torque.limit'), lim.limit)}
        {field('torqueDevLimit', t('torque.devLimit'), lim.dev)}
        <Button type="button" variant="ghost" mutates disabled={settings.presentationMode} onClick={() => void update({ torqueLimit: undefined, torqueDevLimit: undefined })}>{t('torque.resetLimits')}</Button>
      </div>
    </section>
  )
}
