import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useSettings } from '../stores/settingsStore'
import { TopBar } from './TopBar'
import { PwaBanner } from './PwaBanner'

export function Layout() {
  const path = useLocation().pathname
  const view = useSettings((s) => s.settings.view)
  const update = useSettings((s) => s.update)
  // Remember the last view so the app reopens where the user left it.
  useEffect(() => {
    const current = path.startsWith('/admin') ? 'admin' : path.startsWith('/work') ? 'work' : null
    if (current && current !== view) void update({ view: current })
  }, [path, view, update])
  return (
    <div className="flex min-h-full flex-col">
      <TopBar />
      <main className="flex-1 pb-24">
        <Outlet />
      </main>
      <PwaBanner />
    </div>
  )
}
