import { useState } from 'react'
import { CameraIcon, NoteIcon } from '../../ui/icons'
import { useTranslation } from 'react-i18next'
import { repos } from '../../data/repositories'
import { Button } from '../../ui/Button'
import { Modal } from '../../ui/Modal'
import { DictateButton } from '../../ui/DictateButton'
import { useSettings } from '../../stores/settingsStore'
import { PhotoPicker } from '../photos/PhotoPicker'

/** Quick note from the bench; appended to the job notes with a timestamp. Photos are added in Phase 2. */
export function QuickCapture({ jobId, stageId }: { jobId: string; stageId?: string }) {
  const { t } = useTranslation()
  const company = useSettings((s) => s.settings.dataMode === 'company')
  const [open, setOpen] = useState(false)
  const [photoOpen, setPhotoOpen] = useState(false)
  const [text, setText] = useState('')
  const save = async () => {
    const job = await repos.jobs.get(jobId)
    if (!job || !text.trim()) return
    const stamp = new Date().toLocaleString()
    await repos.jobs.update(jobId, { notes: `${job.notes ? job.notes + '\n' : ''}[${stamp}] ${text.trim()}` })
    setText('')
    setOpen(false)
  }
  return (
    <>
      <div className={company ? 'grid grid-cols-2 gap-3' : ''}>
        <Button big mutates icon={NoteIcon} className="w-full" onClick={() => setOpen(true)}>{t('timer.quickNote')}</Button>
        {company && <Button big mutates icon={CameraIcon} className="w-full" onClick={() => setPhotoOpen(true)}>{t('photos.photo')}</Button>}
      </div>
      <Modal open={photoOpen} title={t('photos.addToStage')} onClose={() => setPhotoOpen(false)} footer={<Button onClick={() => setPhotoOpen(false)}>{t('common.close')}</Button>}>
        <PhotoPicker big links={{ jobId, jobStageId: stageId }} onAdded={() => setPhotoOpen(false)} />
      </Modal>
      <Modal open={open} title={t('timer.quickNote')} onClose={() => setOpen(false)}
        footer={<><Button onClick={() => setOpen(false)}>{t('common.cancel')}</Button><Button variant="primary" onClick={() => void save()}>{t('common.save')}</Button></>}>
        <textarea className="input min-h-32 py-2" value={text} onChange={(e) => setText(e.target.value)} aria-label={t('timer.quickNote')} />
        <DictateButton onText={(s) => setText((v) => (v ? v + ' ' : '') + s)} />
      </Modal>
    </>
  )
}
