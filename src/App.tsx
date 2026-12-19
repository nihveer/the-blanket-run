import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import { AppShell } from '@/app/AppShell'
import { AuthGate } from '@/app/AuthGate'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import { NotFoundPage, PlaceholderPage } from '@/app/Placeholder'
import { ActivityPage, BoardPage, ResetDemoPage } from '@/pages/CoordinatorPages'
import { DashboardPage } from '@/pages/DashboardPage'
import { FindRunPage } from '@/pages/FindRunPage'
import { InventoryPage } from '@/pages/InventoryPage'
import { MyRunsPage, RunDetailPage } from '@/pages/MyRunsPage'
import { NeedsPage } from '@/pages/NeedsPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      refetchIntervalInBackground: false,
    },
  },
})

const PAGES: { path: string; title: string; blurb: string }[] = [
  {
    path: '/coordinator/race-lab',
    title: 'Race Lab',
    blurb: 'Simulated simultaneous claims will appear here.',
  },
]

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthGate>
          <BrowserRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/runs/find" element={<FindRunPage />} />
                <Route path="/runs/mine" element={<MyRunsPage />} />
                <Route path="/runs/:claimId" element={<RunDetailPage />} />
                <Route path="/needs" element={<NeedsPage />} />
                <Route path="/inventory" element={<InventoryPage />} />
                <Route path="/activity" element={<ActivityPage />} />
                <Route path="/coordinator/board" element={<BoardPage />} />
                <Route path="/coordinator/demo" element={<ResetDemoPage />} />
                {PAGES.map((p) => (
                  <Route
                    key={p.path}
                    path={p.path}
                    element={<PlaceholderPage title={p.title} blurb={p.blurb} />}
                  />
                ))}
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthGate>
        <Toaster theme="dark" position="top-center" />
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
