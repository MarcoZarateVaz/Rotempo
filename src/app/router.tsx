import { createHashRouter, Navigate } from 'react-router'
import { Layout } from './Layout'
import { WorkView } from '../views/work/WorkView'
import { AdminLayout } from '../views/admin/AdminLayout'
import { Dashboard } from '../views/admin/Dashboard'
import { SettingsPage } from '../views/admin/SettingsPage'
import { JobsList } from '../features/jobs/JobsList'
import { JobForm } from '../features/jobs/JobForm'
import { JobDetail } from '../features/jobs/JobDetail'
import { TimesheetPage } from '../features/timesheet/TimesheetPage'
import { StatsPage } from '../features/stats/StatsPage'
import { CatalogsPage } from '../features/catalogs/CatalogsPage'
import { ModelPage } from '../features/catalogs/ModelPage'
import { ReportsPage } from '../features/reports/ReportsPage'
import { JobReportPage } from '../features/reports/JobReportPage'
import { ItemPage } from '../features/sheets/ItemPage'
import { PeoplePage } from '../features/people/PeoplePage'
import { HealthPage } from '../features/health/HealthPage'
import { PdfSamplesPage } from '../features/settings/PdfSamplesPage'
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
      // New job from the punch board, without going through Admin (and its PIN).
      { path: 'work/new', element: <section className="mx-auto w-full max-w-5xl p-4 sm:py-6"><JobForm back="/work" /></section> },
      {
        path: 'admin',
        element: <AdminLayout />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'jobs', element: <JobsList /> },
          { path: 'jobs/new', element: <JobForm /> },
          { path: 'jobs/:id', element: <JobDetail /> },
          { path: 'jobs/:id/edit', element: <JobForm /> },
          { path: 'jobs/:id/report', element: <JobReportPage /> },
          { path: 'items/:id', element: <ItemPage /> },
          { path: 'timesheet', element: <TimesheetPage /> },
          { path: 'people', element: <PeoplePage /> },
          { path: 'health', element: <HealthPage /> },
          { path: 'stats', element: <StatsPage /> },
          { path: 'catalogs', element: <CatalogsPage /> },
          { path: 'models/:id', element: <ModelPage /> },
          { path: 'reports', element: <ReportsPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'settings/pdf-samples', element: <PdfSamplesPage /> },
        ],
      },
      // Manifest shortcut "Nuevo trabajo"
      { path: 'jobs/new', element: <Navigate to="/admin/jobs/new" replace /> },
      { path: '*', element: <Home /> },
    ],
  },
])
