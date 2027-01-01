import { useTranslation } from 'react-i18next'
import { syncNow, useSync } from '../../data/sync'
import { useSettings } from '../../stores/settingsStore'
import { useFormat } from '../../ui/hooks'
import { RefreshIcon } from '../../ui/icons'

/** With sync on, floating on every screen: refresh now, and when it was last in sync (1.65, Joker). `lift`: above the mini control. `inDial`: small, in the free corner of Quick control's dial, where the bottom is full of buttons. */
export function SyncButton({ lift, inDial }: { lift?: boolean; inDial?: boolean }) {
  const { t } = useTranslation()
  const f = useFormat()
  const { busy, lastAt, offline, problem, team, allTeams } = useSync()
  const group = allTeams ? t('sync.every') : team
  if (!useSettings((s) => s.settings.syncOn)) return null
  const bad = offline || !!problem
  const label = busy ? t('sync.busy') : offline ? t('sync.noNet') : problem ? t('sync.check') : t('sync.refresh')
  return (
    <button type="button" data-testid="sync-button" aria-busy={busy} onClick={() => { if (!busy) void syncNow({ ask: true, all: true }) }}
      className={`z-30 flex min-h-12 items-center border bg-surface-2/95 transition-transform active:scale-95 motion-reduce:transform-none ${bad ? 'border-warn' : 'border-border-strong'} ${inDial ? 'absolute right-0 top-0 w-[4.75rem] flex-col justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-center' : `mini-in fixed right-3 gap-2 rounded-full py-1.5 pl-3 pr-4 text-left shadow-lg backdrop-blur ${lift ? 'bottom-[calc(5rem+env(safe-area-inset-bottom))]' : 'bottom-[max(0.75rem,env(safe-area-inset-bottom))]'}`}`}>
      <RefreshIcon size={20} aria-hidden className={`shrink-0 ${bad ? 'text-warn' : 'text-accent'} ${busy ? 'animate-spin motion-reduce:animate-none' : ''}`} />
      <span className="leading-tight">
        <span className={inDial ? 'sr-only' : `block text-sm font-semibold ${bad || busy ? '' : 'max-sm:sr-only'}`}>{label}</span>
        <span className="block text-[0.8125rem] tabular-nums text-muted">{inDial ? <><span className="sr-only">{t('sync.lastShort', { time: '' })}</span>{lastAt ? f.moment(lastAt) : t('sync.never')}</> : <span className="flex whitespace-nowrap">{/* On a phone only the icon and the time are seen, so the button covers little of what is under it; the rest is read aloud. */}
            {group && <span className="max-sm:sr-only"><span className="max-w-36 truncate font-semibold text-text" data-testid="sync-team">{group}</span><span aria-hidden className="px-1">·</span></span>}<span><span className="max-sm:sr-only">{t('sync.lastShort', { time: '' })}</span>{lastAt ? f.moment(lastAt) : t('sync.never')}</span></span>}</span>
      </span>
    </button>
  )
}
