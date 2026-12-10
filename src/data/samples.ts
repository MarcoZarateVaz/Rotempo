import { RotempoDB } from './db'
import { loadDemoData } from './demo'
import { createJobRepo } from './repositories/jobRepo'
import { newId } from './ids'
import { compressImage } from '../domain/photos'
import { addDays, startOfDay, MS_HOUR, MS_MIN } from '../domain/time'
import type { Job, Photo, TimeEntry } from '../domain/types'

/**
 * Six fictitious jobs to try the PDF report and its Share button without touching the
 * user's data: they live in a separate database on the device ("rotempo-samples"),
 * filled with the demo records and rebuilt once per session so dates stay current.
 */
export const SAMPLES_DB_NAME = 'rotempo-samples'
export const PHOTO_SAMPLE_ORDER = 'ORD-DEMO-200'
/** Shop photos shipped with the app for the photo sample (public/samples/photos/01–14.jpg). */
export const SAMPLE_PHOTO_COUNT = 14
export type PhotoSource = (n: number) => Promise<Blob>

const fetchPhoto: PhotoSource = async (n) => {
  const r = await fetch(`${import.meta.env.BASE_URL}samples/photos/${String(n).padStart(2, '0')}.jpg`)
  if (!r.ok) throw new Error(`photo ${n}: ${r.status}`)
  return r.blob()
}

/** Width and height plus a small thumbnail; without a canvas (tests) the photo stands in for both. */
async function measure(blob: Blob): Promise<{ width: number; height: number; thumb: Blob }> {
  if (typeof document === 'undefined') return { width: 1280, height: 598, thumb: blob }
  const t = await compressImage(blob, { maxDim: 320, quality: 0.7 })
  const bmp = await createImageBitmap(blob)
  const size = { width: bmp.width, height: bmp.height }
  bmp.close()
  return { ...size, thumb: t.blob }
}

let ready: Promise<{ db: RotempoDB; jobs: Job[] }> | null = null

export function loadSamples(): Promise<{ db: RotempoDB; jobs: Job[] }> {
  ready ??= (async () => {
    const db = new RotempoDB(SAMPLES_DB_NAME)
    await loadDemoData(db)
    await addPhotoSample(db)
    return { db, jobs: await pickSamples(db) }
  })().catch((e: unknown) => {
    ready = null
    throw e
  })
  return ready
}

/**
 * A finished job with two photos on every stage it went through. One stage (laser marking)
 * is skipped, so the PDF shows that skipped stages stay out of it. Photos that cannot be
 * loaded (offline on first use) are left out; the job is still there.
 */
export async function addPhotoSample(db: RotempoDB, photo: PhotoSource = fetchPhoto, today = Date.now()): Promise<Job> {
  const jobs = createJobRepo(db)
  const model = (await db.models.toArray()).sort((a, b) => a.name.localeCompare(b.name))[0]
  const customer = (await db.customers.toArray()).sort((a, b) => a.name.localeCompare(b.name))[0]
  const staff = (await db.people.toArray()).filter((p) => p.role === 'technician').sort((a, b) => a.name.localeCompare(b.name))
  const templates = await db.stageTemplates.toArray()
  let start = startOfDay(addDays(today, -9)) + 7 * MS_HOUR
  while ([0, 6].includes(new Date(start).getDay())) start = addDays(start, 1)
  const job = await jobs.create({
    jobTypeId: model?.jobTypeId ?? (await db.jobTypes.toArray())[0]!.id, modelId: model?.id, quantity: 1, status: 'done', timingMode: 'stages',
    isRework: false, excludeFromStats: false, receivedAt: start, dueAt: addDays(start, 4),
    customerId: customer?.id, orderNumber: PHOTO_SAMPLE_ORDER, notes: 'Trabajo de ejemplo con fotos por etapa (demo)',
  }, [{ serialNumber: 'DEMO-FOTO-1' }])
  const stages = await jobs.stages(job.id)
  const t = Date.now()
  const entries: TimeEntry[] = []
  const photos: Photo[] = []
  let cursor = start
  let n = 1
  for (const [i, st] of stages.entries()) {
    const skipped = templates.find((x) => x.id === st.stageTemplateId)?.builtinKey === 'laserMarking'
    await db.jobStages.put({ ...st, status: skipped ? 'skipped' : 'done' })
    if (skipped) continue
    const dur = (40 + ((i * 23) % 45)) * MS_MIN
    const who = staff[i % Math.max(1, staff.length)]
    entries.push({ id: newId(), createdAt: t, updatedAt: t, jobId: job.id, jobStageId: st.id, personId: who?.id, kind: 'work', startAt: cursor, endAt: cursor + dur, source: 'manual' })
    for (let k = 0; k < 2 && n <= SAMPLE_PHOTO_COUNT; k++, n++) {
      try {
        const blob = await photo(n)
        const { width, height, thumb } = await measure(blob)
        const at = cursor + ((k + 1) * dur) / 3
        photos.push({ id: newId(), createdAt: at, updatedAt: at, blob, thumb, width, height, tags: [k === 0 ? 'before' : 'after'], shapes: [], jobId: job.id, jobStageId: st.id })
      } catch (e) {
        console.warn('sample photo not loaded', e)
      }
    }
    cursor += dur
    if (new Date(cursor).getHours() >= 15) cursor = startOfDay(addDays(cursor, 1)) + 7 * MS_HOUR
  }
  await db.timeEntries.bulkAdd(entries)
  await db.jobs.update(job.id, { closedAt: entries.at(-1)?.endAt ?? start })
  if (photos.length) await db.photos.bulkAdd(photos)
  return job
}

/** The photo sample, three finished jobs (with a piece sheet, a parts error and a rework) and two open ones. */
export async function pickSamples(db: RotempoDB): Promise<Job[]> {
  const all = (await db.jobs.toArray()).sort((a, b) => a.receivedAt - b.receivedAt)
  const done = all.filter((j) => j.status === 'done' && j.orderNumber !== PHOTO_SAMPLE_ORDER)
  const picks = [all.find((j) => j.orderNumber === PHOTO_SAMPLE_ORDER), done[0], done[1], done.find((j) => j.isRework), all.find((j) => j.status === 'in_progress'), all.find((j) => j.status === 'waiting_parts')]
  const out: Job[] = []
  const max = picks[0] ? 6 : 5
  for (const j of [...picks, ...done]) if (j && !out.includes(j) && out.length < max) out.push(j)
  return out
}
