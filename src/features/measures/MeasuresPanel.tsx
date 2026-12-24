import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { repos } from '../../data/repositories'
import type { MeasureDraft } from '../../data/repositories/measureRepo'
import type { Job } from '../../domain/types'
import { WHOLE } from '../../domain/photos'
import { parseMm, pieceCount, piecesDone } from '../../domain/measures'
import { CameraIcon, PencilIcon, PlusIcon, RulerIcon, TrashIcon } from '../../ui/icons'
import { Button } from '../../ui/Button'
import { Collapsible, rememberOpen } from '../../ui/Collapsible'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { Modal } from '../../ui/Modal'
import { useReadOnly } from '../../ui/hooks'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { useSettings } from '../../stores/settingsStore'
import { Lightbox } from '../photos/PhotoGallery'
import { PhotoPicker, type TakenPhoto } from '../photos/PhotoPicker'
import { ShapesOverlay } from '../photos/ShapesOverlay'
import { isHeadType } from '../torque/isHeadType'
import { isGripperType } from './isGripperType'

/**
 * Measurements of grippers, and of the heads that need them (1.55, Joker): each one has a name, a reference photo that shows where it is measured,
 * and its millimetres for each piece. More can be added. The next job of the same model starts with the same ones.
 */
export function MeasuresPanel({ job }: { job: Job }) {
  const { t } = useTranslation()
  const readOnly = useReadOnly()
  const addPhoto = useAddPhoto(job.id)
  const type = useLiveQuery(() => db.jobTypes.get(job.jobTypeId), [job.jobTypeId])
  const gripper = isGripperType(type)
  const head = isHeadType(type)
  const first = gripper ? t('measures.first') : undefined
  const data = useLiveQuery(async () => (gripper || head ? repos.measures.list(job, first) : undefined), [gripper, head, job.id, job.jobTypeId, job.modelId, first])
  const [shooting, setShooting] = useState<MeasureDraft | null>(null)
  const [viewing, setViewing] = useState<string | null>(null)
  const [editing, setEditing] = useState<MeasureDraft | 'new' | null>(null)
  if (!data || (head && !data.rows.length)) return null

  const { rows } = data
  const total = pieceCount(job.quantity, rows)
  const done = piecesDone(total, rows)
  /** Everything that writes stores the suggested measurements first. */
  const write = async <T,>(fn: () => Promise<T>) => { await repos.measures.ensure(job, first); return fn() }
  const viewed = rows.find((m) => m.id === viewing)?.photo

  return (
    <Collapsible id="job.measures" icon={RulerIcon} title={t('measures.title')} warn={rows.length > 0 && done < total}
      summary={!rows.length ? undefined : done < total ? t('measures.missing', { n: total - done, total }) : t('checklists.progress', { done, total })}>
      <div className="space-y-3">
        {rows.map((m) => (
          <section key={m.id} aria-label={m.name} className="rounded-xl border border-border bg-surface p-3">
            <div className="mb-3 flex items-center gap-2">
              <h3 className="min-w-0 flex-1 break-words font-bold">{m.name}</h3>
              <Button mutates variant="ghost" className="!px-3" icon={PencilIcon} aria-label={t('measures.edit', { name: m.name })} onClick={() => setEditing(m)} />
            </div>
            {m.photo
              ? <ReferencePhoto measure={m} disabled={readOnly && data.draft} onOpen={() => void write(async () => setViewing(m.id))} />
              : (
                <button type="button" disabled={readOnly} onClick={() => setShooting(m)}
                  className="mb-3 flex w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border-strong bg-surface-2 px-3 py-8 transition-colors hover:bg-surface-3 disabled:opacity-45">
                  <CameraIcon size={32} aria-hidden className="mb-1 text-accent" />
                  <span className="font-semibold">{t('measures.takePhoto')}</span>
                  <span className="text-sm text-muted">{t('measures.photoHint')}</span>
                </button>
              )}
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
              {Array.from({ length: total }, (_, i) => (
                <MmBox key={i} label={t(head ? 'measures.headValue' : 'measures.value', { n: i + 1 })} value={m.values[i] ?? null} readOnly={readOnly}
                  onSave={(v) => write(() => repos.measures.setValue(m.id, i, v))} />
              ))}
            </div>
          </section>
        ))}
        <Button big mutates variant="primary" className="w-full !flex-row" icon={PlusIcon} onClick={() => setEditing('new')}>{t('measures.add')}</Button>
      </div>

      {shooting && (
        <PhotoPicker links={{ jobId: job.id, measureId: shooting.id }} direct={{ title: shooting.name, onClose: () => setShooting(null) }} onAdded={() => setShooting(null)}
          onTake={(p) => write(async () => { await addPhoto(shooting.id, p) })} />
      )}
      {viewed && !data.draft && <Lightbox photo={viewed} onClose={() => setViewing(null)} />}
      {editing && (
        <MeasureDialog measure={editing === 'new' ? undefined : editing} suggested={t('measures.next', { n: rows.length + 1 })} onClose={() => setEditing(null)}
          onSave={(name, photo) => write(async () => {
            if (editing !== 'new') return repos.measures.rename(editing.id, name)
            const id = await repos.measures.add(job.id, name)
            if (photo) await addPhoto(id, photo)
          })}
          onDelete={editing === 'new' ? undefined : () => write(() => repos.measures.remove(editing.id))} />
      )}
    </Collapsible>
  )
}

function useAddPhoto(jobId: string) {
  const { photoMaxDim, photoQuality, photoKeepOriginal } = useSettings((s) => s.settings)
  return (measureId: string, p: TakenPhoto) =>
    repos.photos.add(p.file, { jobId, measureId }, { maxDim: photoMaxDim, quality: photoQuality, keepOriginal: photoKeepOriginal, caption: p.caption, shapes: p.shapes, crop: p.crop })
}

/** Heads are measured now and then (Joker): a small button at the end of "How they arrived", until the job has a measurement. */
export function AddHeadMeasure({ job }: { job: Job }) {
  const { t } = useTranslation()
  const addPhoto = useAddPhoto(job.id)
  const [open, setOpen] = useState(false)
  const none = useLiveQuery(async () => !(await repos.measures.list(job)).rows.length, [job.id, job.jobTypeId, job.modelId])
  if (!none && !open) return null
  return (
    <>
      <Button mutates variant="ghost" className="mt-2 !px-2 !text-muted" icon={PlusIcon} onClick={() => setOpen(true)}>{t('measures.addToHead')}</Button>
      {open && <MeasureDialog suggested={t('measures.next', { n: 1 })} onClose={() => setOpen(false)} onSave={async (name, photo) => {
        rememberOpen('job.measures')
        const id = await repos.measures.add(job.id, name)
        if (photo) await addPhoto(id, photo)
      }} />}
    </>
  )
}

function ReferencePhoto({ measure, disabled, onOpen }: { measure: MeasureDraft; disabled: boolean; onOpen: () => void }) {
  const { t } = useTranslation()
  const photo = measure.photo!
  // Every save reads the photo again: the same one keeps its picture on screen, unless it was cropped.
  const { x, y, w, h } = photo.crop ?? WHOLE
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const blob = useMemo(() => photo.blob, [photo.id, x, y, w, h])
  const url = useBlobUrl(blob)
  return (
    <button type="button" disabled={disabled} onClick={onOpen} aria-label={t('measures.openPhoto', { name: measure.name })}
      className="mb-3 flex w-full justify-center overflow-hidden rounded-lg border border-border bg-surface-3">
      {/* Whole photo, never cropped: the marks drawn on it must be seen. */}
      <span className="relative block" style={{ aspectRatio: `${photo.width}/${photo.height}`, width: `min(100%, ${(20 * photo.width) / photo.height}rem)` }}>
        {url && <img src={url} alt="" className="h-full w-full" />}
        <ShapesOverlay shapes={photo.shapes} width={photo.width} height={photo.height} />
      </span>
    </button>
  )
}

/** Saved when the box is left, like "How they arrived". */
function MmBox({ label, value, readOnly, onSave }: { label: string; value: number | null; readOnly: boolean; onSave: (v: number | null) => Promise<void> }) {
  const { t } = useTranslation()
  /** Only while typing; otherwise the box shows what is stored. */
  const [text, setText] = useState<string | null>(null)
  useEffect(() => setText(null), [value]) // stored: what was typed gives way to it
  const bad = text !== null && parseMm(text) === undefined
  const leave = async () => {
    if (text === null) return
    const v = parseMm(text)
    if (v === undefined) return // stays as typed, with the notice
    if (v === value) return setText(null)
    await onSave(v).catch((e) => console.error(e))
  }
  return (
    <label className="label">{label}
      <input className="input mt-1 font-bold" inputMode="decimal" readOnly={readOnly} aria-invalid={bad} value={text ?? (value === null ? '' : String(value))}
        onChange={(e) => setText(e.target.value)} onBlur={() => void leave()} />
      {bad && <span role="alert" className="mt-1 block text-xs text-alert">{t('measures.badNumber')}</span>}
    </label>
  )
}

/** A new measurement (name and photo), or the name of one that is there. */
function MeasureDialog({ measure, suggested, onClose, onSave, onDelete }: {
  measure?: MeasureDraft
  suggested: string
  onClose: () => void
  onSave: (name: string, photo?: TakenPhoto) => Promise<unknown>
  onDelete?: () => Promise<unknown>
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(measure?.name ?? suggested)
  const [photo, setPhoto] = useState<TakenPhoto>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(false)
  const url = useBlobUrl(photo?.view ?? photo?.file)
  const [size, setSize] = useState<[number, number]>()
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError('')
    try { await fn(); onClose() } catch (e) { console.error(e); setError(t('photos.saveError')); setBusy(false) }
  }
  return (
    <Modal open title={measure ? t('measures.editTitle') : t('measures.newTitle')} onClose={onClose}
      footer={<>
        {onDelete && <Button mutates icon={TrashIcon} disabled={busy} className="w-full !text-alert" onClick={() => setAsking(true)}>{t('measures.delete')}</Button>}
        <Button disabled={busy} onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="primary" mutates disabled={busy || !name.trim()} onClick={() => void run(() => onSave(name, photo))}>{busy ? t('common.working') : t('common.save')}</Button>
      </>}>
      <label className="label">{t('measures.name')}
        <input className="input mt-1" value={name} maxLength={60} onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} />
      </label>
      {!measure && (
        <div className="mt-4 space-y-2">
          <p className="label">{t('measures.photo')}</p>
          {url
            ? (
              <div className="relative mx-auto w-fit overflow-hidden rounded-lg border border-border">
                <img src={url} alt={t('measures.photo')} className="max-h-56" onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} />
                {photo && size && <ShapesOverlay shapes={photo.shapes} width={size[0]} height={size[1]} />}
              </div>
            )
            : <p className="text-sm text-muted">{t('measures.photoHint')}</p>}
          <PhotoPicker links={{}} onTake={setPhoto} />
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-alert">{error}</p>}
      {onDelete && <ConfirmDialog open={asking} danger title={t('measures.delete')} message={t('measures.deleteMessage')} confirmLabel={t('common.delete')}
        onCancel={() => setAsking(false)} onConfirm={() => { setAsking(false); void run(onDelete) }} />}
    </Modal>
  )
}
