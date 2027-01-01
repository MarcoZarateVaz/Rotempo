import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useSettings } from '../stores/settingsStore'
import { TopBar } from './TopBar'
import { PwaBanner } from './PwaBanner'
import { PageTransition } from './PageTransition'
import { isAdminPath } from './pageMotion'
import { SyncButton } from '../features/sync/SyncButton'
import { MiniControl } from '../features/control/QuickControl'

export function Layout() {
  const path = useLocation().pathname
  const view = useSettings((s) => s.settings.view)
  const update = useSettings((s) => s.update)
  const syncOn = useSettings((s) => !!s.settings.syncOn)
  // Writing a job down: its own Save stays at the bottom.
  const form = /\/(new|edit)$/.test(path)
  // A technician's phone: the mini control sits at the bottom of every screen but Quick control, which has the big buttons.
  const mini = useSettings((s) => s.settings.deviceRole === 'tech') && path !== '/work/control' && !form
  // Remember the last view so the app reopens where the user left it.
  useEffect(() => {
    const current = path.startsWith('/admin') ? 'admin' : path.startsWith('/work') ? 'work' : null
    if (current && current !== view) void update({ view: current })
  }, [path, view, update])
  return (
    <div className="flex min-h-full flex-col">
      <TopBar />
      {/* overflow-x-clip hides the sideways slide of a page without breaking sticky bars. */}
      <main className={`flex-1 overflow-x-clip ${mini ? 'pb-40' : form ? '' : 'pb-24'}`}>
        {/* These pages share one wrapper (the PIN check of AdminLayout); they animate inside it. */}
        <PageTransition id={isAdminPath(path) ? '/admin' : path}>
          <Outlet />
        </PageTransition>
      </main>
      <PwaBanner lift={mini || form} over={syncOn && !form} />
      {/* Quick control places its own. */}
      {!form && path !== '/work/control' && <SyncButton lift={mini} />}
      {mini && <MiniControl />}
    </div>
  )
}
