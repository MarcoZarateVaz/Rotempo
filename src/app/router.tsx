import { createHashRouter, Navigate } from 'react-router'
import { Layout } from './Layout'
import { WorkView } from '../views/work/WorkView'
import { QuickControlPage } from '../features/control/QuickControl'
import { AdminLayout } from '../views/admin/AdminLayout'
import { useSettings } from '../stores/settingsStore'

// Admin screens load on first use, so the punch board (the screen used all day) opens light.
// The service worker still caches every file, so they also open without internet.
const page = <K extends string>(name: K, load: () => Promise<Record<K, React.ComponentType>>) =>
  async () => ({ Component: (await load())[name] })

function Home() {
  const { view, deviceRole } = useSettings((s) => s.settings)
  // The area lead never punches: their phone opens on the jobs the technicians sent.
  if (deviceRole === 'lead') return <Navigate to="/admin/jobs" replace />
  return <Navigate to={view === 'admin' ? '/admin' : '/work'} replace />
}

// Hash routing works on any static host and from a local server without rewrites.
export const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'work', element: <WorkView /> },
      // Quick control for a technician's phone (1.40): the open jobs as a media player.
      { path: 'work/control', element: <QuickControlPage /> },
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
          { path: 'more', lazy: page('MorePage', () => import('../views/admin/MorePage')) },
          { path: 'jobs', lazy: page('JobsList', () => import('../features/jobs/JobsList')) },
          { path: 'jobs/new', lazy: page('JobForm', () => import('../features/jobs/JobForm')) },
          { path: 'jobs/trash', lazy: page('TrashPage', () => import('../features/jobs/TrashPage')) },
          { path: 'jobs/:id', lazy: page('JobDetail', () => import('../features/jobs/JobDetail')) },
          { path: 'jobs/:id/edit', lazy: page('JobForm', () => import('../features/jobs/JobForm')) },
          { path: 'jobs/:id/report', lazy: page('JobReportPage', () => import('../features/reports/JobReportPage')) },
          { path: 'timesheet', lazy: page('TimesheetPage', () => import('../features/timesheet/TimesheetPage')) },
          { path: 'timesheet/team', lazy: page('TeamPage', () => import('../features/team/TeamPage')) },
          { path: 'names', lazy: page('NamesPage', () => import('../features/catalogs/NamesPage')) },
          { path: 'people', lazy: page('PeoplePage', () => import('../features/people/PeoplePage')) },
          { path: 'health', lazy: page('HealthPage', () => import('../features/health/HealthPage')) },
          { path: 'stats', lazy: page('StatsPage', () => import('../features/stats/StatsPage')) },
          { path: 'catalogs', lazy: page('CatalogsPage', () => import('../features/catalogs/CatalogsPage')) },
          { path: 'models/:id', lazy: page('ModelPage', () => import('../features/catalogs/ModelPage')) },
          // Excel and the PDF header live in Settings since 1.40.
          { path: 'reports', element: <Navigate to="/admin/settings/reports" replace /> },
          { path: 'settings', lazy: page('SettingsPage', () => import('../views/admin/SettingsPage')) },
          { path: 'settings/pdf-samples', lazy: page('PdfSamplesPage', () => import('../features/settings/PdfSamplesPage')) },
          { path: 'settings/:id', lazy: page('SettingsGroupPage', () => import('../views/admin/SettingsPage')) },
        ],
      },
      // Manifest shortcut "Nuevo trabajo"
      { path: 'jobs/new', element: <Navigate to="/admin/jobs/new" replace /> },
      { path: '*', element: <Home /> },
    ],
  },
])
