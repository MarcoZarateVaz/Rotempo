import { createHashRouter, Navigate } from 'react-router'
import { Layout } from './Layout'
import { WorkView } from '../views/work/WorkView'
import { AdminLayout } from '../views/admin/AdminLayout'
import { useSettings } from '../stores/settingsStore'

// Admin screens load on first use, so the punch board (the screen used all day) opens light.
// The service worker still caches every file, so they also open without internet.
const page = <K extends string>(name: K, load: () => Promise<Record<K, React.ComponentType>>) =>
  async () => ({ Component: (await load())[name] })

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
      // New job from the punch board, without going through Admin (and its PIN).
      { path: 'work/new', lazy: async () => {
        const { JobForm } = await import('../features/jobs/JobForm')
        return { Component: () => <section className="mx-auto w-full max-w-5xl p-4 sm:py-6"><JobForm back="/work" /></section> }
      } },
      {
        path: 'admin',
        element: <AdminLayout />,
        children: [
          { index: true, lazy: page('Dashboard', () => import('../views/admin/Dashboard')) },
          { path: 'jobs', lazy: page('JobsList', () => import('../features/jobs/JobsList')) },
          { path: 'jobs/new', lazy: page('JobForm', () => import('../features/jobs/JobForm')) },
          { path: 'jobs/trash', lazy: page('TrashPage', () => import('../features/jobs/TrashPage')) },
          { path: 'jobs/:id', lazy: page('JobDetail', () => import('../features/jobs/JobDetail')) },
          { path: 'jobs/:id/edit', lazy: page('JobForm', () => import('../features/jobs/JobForm')) },
          { path: 'jobs/:id/report', lazy: page('JobReportPage', () => import('../features/reports/JobReportPage')) },
          { path: 'items/:id', lazy: page('ItemPage', () => import('../features/sheets/ItemPage')) },
          { path: 'timesheet', lazy: page('TimesheetPage', () => import('../features/timesheet/TimesheetPage')) },
          { path: 'people', lazy: page('PeoplePage', () => import('../features/people/PeoplePage')) },
          { path: 'health', lazy: page('HealthPage', () => import('../features/health/HealthPage')) },
          { path: 'stats', lazy: page('StatsPage', () => import('../features/stats/StatsPage')) },
          { path: 'catalogs', lazy: page('CatalogsPage', () => import('../features/catalogs/CatalogsPage')) },
          { path: 'models/:id', lazy: page('ModelPage', () => import('../features/catalogs/ModelPage')) },
          { path: 'reports', lazy: page('ReportsPage', () => import('../features/reports/ReportsPage')) },
          { path: 'settings', lazy: page('SettingsPage', () => import('../views/admin/SettingsPage')) },
          { path: 'settings/pdf-samples', lazy: page('PdfSamplesPage', () => import('../features/settings/PdfSamplesPage')) },
        ],
      },
      // Manifest shortcut "Nuevo trabajo"
      { path: 'jobs/new', element: <Navigate to="/admin/jobs/new" replace /> },
      { path: '*', element: <Home /> },
    ],
  },
])
