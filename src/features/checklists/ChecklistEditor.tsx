import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { newId, now } from '../../data/ids'
import type { ChecklistTemplate } from '../../domain/types'
import { useNames } from '../../ui/useNames'
import { Button } from '../../ui/Button'

/** Editable checklists by stage, type and model. Items: one per line. */
export function ChecklistEditor() {
  const { t } = useTranslation()
  const names = useNames()
  const lists = useLiveQuery(async () => (await db.checklistTemplates.toArray()).filter((c) => !c.deletedAt), [])
  const [name, setName] = useState('')
  const put = (c: ChecklistTemplate) => db.checklistTemplates.put({ ...c, updatedAt: now() })
  if (!lists || !names.data) return null
  const types = names.data.jobTypes.filter((x) => !x.deletedAt)
  const stages = names.data.stages.filter((x) => !x.deletedAt)
  return (
    <section className="card space-y-3">
      <p className="text-sm text-muted">{t('checklists.help')}</p>
      {lists.map((c) => (
        <div key={c.id} className="space-y-2 rounded-lg border border-border p-3">
          <div className="grid gap-2 sm:grid-cols-4">
            <input className="input" aria-label={t('catalogs.name')} defaultValue={c.name} onBlur={(e) => e.target.value.trim() && void put({ ...c, name: e.target.value.trim() })} />
            <select className="input" aria-label={t('jobs.type')} value={c.jobTypeId ?? ''} onChange={(e) => void put({ ...c, jobTypeId: e.target.value || undefined, modelId: undefined })}>
              <option value="">{t('checklists.anyType')}</option>
              {types.map((x) => <option key={x.id} value={x.id}>{names.jobType(x.id)}</option>)}
            </select>
            <select className="input" aria-label={t('jobs.model')} value={c.modelId ?? ''} onChange={(e) => void put({ ...c, modelId: e.target.value || undefined })}>
              <option value="">{t('checklists.anyModel')}</option>
              {names.data!.models.filter((m) => !m.deletedAt && (!c.jobTypeId || m.jobTypeId === c.jobTypeId)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <select className="input" aria-label={t('sessions.stage')} value={c.stageTemplateId ?? ''} onChange={(e) => void put({ ...c, stageTemplateId: e.target.value || undefined })}>
              <option value="">{t('checklists.wholeJob')}</option>
              {stages.map((s) => <option key={s.id} value={s.id}>{names.stage(s.id)}</option>)}
            </select>
          </div>
          <textarea className="input min-h-28 py-2" aria-label={t('checklists.items')} placeholder={t('checklists.itemsHint')}
            defaultValue={c.items.map((i) => i.text).join('\n')}
            onBlur={(e) => {
              const lines = e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
              // Keep ids of unchanged lines so past results stay attached.
              const items = lines.map((text) => c.items.find((i) => i.text === text) ?? { id: newId(), text })
              void put({ ...c, items })
            }} />
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={c.active} onChange={(e) => void put({ ...c, active: e.target.checked })} />{t('catalogs.active')}</label>
            <Button variant="ghost" mutates className="ml-auto !text-alert" onClick={() => void put({ ...c, deletedAt: now() })}>{t('common.delete')}</Button>
          </div>
        </div>
      ))}
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        const t0 = now()
        void db.checklistTemplates.add({ id: newId(), createdAt: t0, updatedAt: t0, name: name.trim(), items: [], active: true })
        setName('')
      }}>
        <input className="input flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('checklists.newName')} aria-label={t('checklists.newName')} />
        <Button type="submit" variant="primary" mutates>{t('common.add')}</Button>
      </form>
    </section>
  )
}
