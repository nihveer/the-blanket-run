import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import { AppShell } from '@/app/AppShell'
import { AuthGate } from '@/app/AuthGate'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import { NotFoundPage, PlaceholderPage } from '@/app/Placeholder'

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
    path: '/',
    title: "Tonight's winter run",
    blurb: 'Stock, shelter needs and active runs will appear here.',
  },
  {
    path: '/runs/find',
    title: 'Find a run',
    blurb: 'Claimable bundles matched to shelter needs will appear here.',
  },
  {
    path: '/runs/mine',
    title: 'My runs',
    blurb: 'Your claimed, picked-up and delivered runs will appear here.',
  },
  {
    path: '/runs/:claimId',
    title: 'Run details',
    blurb: 'The timeline and route for one run will appear here.',
  },
  {
    path: '/needs',
    title: 'Shelter needs',
    blurb: 'What each shelter has asked for will appear here.',
  },
  {
    path: '/inventory',
    title: 'Inventory',
    blurb: 'Collection points and their bundles will appear here.',
  },
  {
    path: '/activity',
    title: 'Activity',
    blurb: 'A live feed of claims, pickups and deliveries will appear here.',
  },
  {
    path: '/coordinator/board',
    title: 'Run board',
    blurb: 'Active runs and the review queue will appear here.',
  },
  {
    path: '/coordinator/race-lab',
    title: 'Race Lab',
    blurb: 'Simulated simultaneous claims will appear here.',
  },
  {
    path: '/coordinator/demo',
    title: 'Reset demo data',
    blurb: 'Restoring the fictional demo dataset will happen here.',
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
