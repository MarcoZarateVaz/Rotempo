import { createHashRouter, Navigate } from 'react-router'
import { Layout } from './Layout'
import { WorkView } from '../views/work/WorkView'
import { AdminLayout } from '../views/admin/AdminLayout'
import { Dashboard } from '../views/admin/Dashboard'
import { SettingsPage } from '../views/admin/SettingsPage'
import { useSettings } from '../stores/settingsStore'

function Home() {
  const view = useSettings((s) => s.settings.view)
  return <Navigate to={view === 'admin' ? '/admin' : '/work'} replace />
}

// Hash routing works on any static host and from a local server without rewrites.
export const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'work', element: <WorkView /> },
      {
        path: 'admin',
        element: <AdminLayout />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'settings', element: <SettingsPage /> },
        ],
      },
      { path: '*', element: <Home /> },
    ],
  },
])
