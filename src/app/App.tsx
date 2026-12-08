import { useEffect } from 'react'
import { RouterProvider } from 'react-router'
import { router } from './router'
import { useSettings } from '../stores/settingsStore'
import { db } from '../data/db'
import { ensureSeeded } from '../data/seed'

export function App() {
  const loaded = useSettings((s) => s.loaded)
  const load = useSettings((s) => s.load)
  useEffect(() => {
    void ensureSeeded(db).then(load)
  }, [load])
  if (!loaded) return null
  return <RouterProvider router={router} />
}
