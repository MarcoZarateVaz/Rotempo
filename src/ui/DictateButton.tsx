import { useEffect, useRef, useState } from 'react'
import { MicIcon } from './icons'
import { useTranslation } from 'react-i18next'
import { LOCALE_TAG } from '../i18n'
import { useSettings } from '../stores/settingsStore'
import { Button } from './Button'

/**
 * Voice dictation that ONLY runs on-device. Browser speech recognition normally
 * sends audio to a cloud service, which would break the 100 % local rule, so we
 * require the on-device mode (SpeechRecognition.processLocally) to be available.
 * Otherwise we suggest the phone keyboard's own microphone button.
 */
interface SR {
  lang: string
  interimResults: boolean
  continuous: boolean
  processLocally: boolean
  start(): void
  stop(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> & { length: number } }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
}
interface SRCtor {
  new (): SR
  available?(o: { langs: string[]; processLocally: boolean }): Promise<string>
}

const ctor = (): SRCtor | undefined =>
  (window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: SRCtor }).webkitSpeechRecognition

export function DictateButton({ onText }: { onText: (s: string) => void }) {
  const { t } = useTranslation()
  const lang = LOCALE_TAG[useSettings((s) => s.settings.language)]
  const [local, setLocal] = useState<boolean | null>(null)
  const [listening, setListening] = useState(false)
  const rec = useRef<SR | null>(null)

  useEffect(() => {
    const C = ctor()
    // Under automation (tests) skip the check: SpeechRecognition.available() crashes the
    // bundled headless Chromium renderer. Real browsers are unaffected.
    if (!C?.available || navigator.webdriver) return setLocal(false)
    C.available({ langs: [lang], processLocally: true }).then((s) => setLocal(s === 'available'), () => setLocal(false))
  }, [lang])

  if (local === null) return null
  if (!local) return <p className="mt-2 text-xs text-muted">{t('dictation.useKeyboard')}</p>

  const toggle = () => {
    if (listening) return rec.current?.stop()
    const C = ctor()!
    const r = new C()
    r.lang = lang
    r.processLocally = true
    r.interimResults = false
    r.continuous = false
    r.onresult = (e) => {
      const last = e.results[e.results.length - 1]
      if (last?.[0]) onText(last[0].transcript)
    }
    r.onend = () => setListening(false)
    r.onerror = () => setListening(false)
    rec.current = r
    r.start()
    setListening(true)
  }
  return (
    <Button className={`mt-2 ${listening ? '!border-alert !text-alert' : ''}`} icon={MicIcon} onClick={toggle} aria-pressed={listening}>
      {listening ? t('dictation.stop') : t('dictation.start')}
    </Button>
  )
}
