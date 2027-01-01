import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LOCALE_TAG } from '../i18n'
import { useSettings } from '../stores/settingsStore'

/** Re-renders every `ms`. Only for display; time is always computed from timestamps. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    const onVis = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [ms])
  return now
}

export function useLocale(): string {
  return LOCALE_TAG[useSettings((s) => s.settings.language)]
}

/** Date/time formatters for the current language. */
/** With spaces that never break. */
const whole = (s: string) => s.replace(/\s/g, '\u00a0')

export function useFormat() {
  const locale = useLocale()
  useTranslation()
  return {
    locale,
    // Dates always carry the day of the week ("mié, 10 dic 2026").
    date: (t: number) => new Date(t).toLocaleDateString(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }),
    time: (t: number) => whole(new Date(t).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })),
    dateTime: (t: number) => new Date(t).toLocaleString(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\s(?=[ap]\.?\s?m)/i, '\u00a0'),
    /** The time, and the day too when it is not today. */
    moment: (t: number) => new Date(t).toLocaleString(locale, { ...(new Date(t).toDateString() === new Date().toDateString() ? {} : { weekday: 'short', day: 'numeric' }), hour: 'numeric', minute: '2-digit' }).replace(/\s(?=[ap]\.?\s?m)/i, '\u00a0'),
    weekday: (t: number) => new Date(t).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }),
    /** Day and month alone, where there is little room. */
    day: (t: number) => new Date(t).toLocaleDateString(locale, { day: 'numeric', month: 'short' }),
    number: (n: number, digits = 2) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n),
  }
}

/** Screen Wake Lock while `active` (keeps the bench screen on while timing). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request('screen')
      } catch {
        /* not allowed (battery saver, etc.) */
      }
      if (cancelled) void lock?.release()
    }
    void acquire()
    const onVis = () => document.visibilityState === 'visible' && void acquire()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVis)
      void lock?.release()
    }
  }, [active])
}
