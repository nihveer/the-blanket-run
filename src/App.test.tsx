import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

// The shell is tested signed-in; Cognito and the network are replaced with fakes.
vi.mock('@/lib/amplify', () => ({ isAmplifyConfigured: true, apiConfig: undefined }))
vi.mock('aws-amplify/auth', () => ({ signOut: vi.fn(), fetchAuthSession: vi.fn() }))
vi.mock('@aws-amplify/ui-react', () => ({
  Authenticator: Object.assign(() => <p>sign-in form</p>, {
    Provider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  }),
  useAuthenticator: () => ({ authStatus: 'authenticated' }),
}))
vi.mock('@/lib/api/system', () => ({
  useMe: () => ({
    data: { volunteerId: 'u-1', name: 'Priya', isCoordinator: true },
    isPending: false,
  }),
  useHealth: () => ({
    data: { ok: true, region: 'ap-south-1', tableReachable: true },
    isPending: false,
    isError: false,
  }),
}))

describe('App shell', () => {
  it('renders the brand, demo banner and dashboard heading', () => {
    window.history.pushState({}, '', '/')
    render(<App />)
    expect(screen.getAllByText('The Blanket Run').length).toBeGreaterThan(0)
    expect(screen.getByText(/all organisations and people are fictional/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /tonight's winter run/i })).toBeInTheDocument()
  })

  it('shows the signed-in name, role and live AWS connection status', () => {
    window.history.pushState({}, '', '/')
    render(<App />)
    expect(screen.getByText('Priya')).toBeInTheDocument()
    expect(screen.getByText('Coordinator')).toBeInTheDocument()
    expect(screen.getByText(/AWS connected · ap-south-1/)).toBeInTheDocument()
  })

  it('navigates between routes and shows a 404 for unknown paths', async () => {
    window.history.pushState({}, '', '/')
    const { unmount } = render(<App />)
    await userEvent.click(screen.getAllByRole('link', { name: 'Find a run' })[0]!)
    expect(screen.getByRole('heading', { name: 'Find a run' })).toBeInTheDocument()
    unmount()

    window.history.pushState({}, '', '/nope')
    render(<App />)
    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument()
  })

  it('offers a skip link to the main content', () => {
    window.history.pushState({}, '', '/')
    render(<App />)
    expect(screen.getByRole('link', { name: /skip to content/i })).toHaveAttribute('href', '#main')
  })
})
