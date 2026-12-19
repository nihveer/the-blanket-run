import { Authenticator, useAuthenticator } from '@aws-amplify/ui-react'
import '@aws-amplify/ui-react/styles.css'
import type { ReactNode } from 'react'
import { LogoMark, Wordmark } from '@/components/brand/Logo'
import { Callout } from '@/components/ui/Callout'
import { isAmplifyConfigured } from '@/lib/amplify'

function Welcome() {
  return (
    <div className="max-w-md text-ice">
      <div className="mb-6 flex items-center gap-2.5">
        <LogoMark size={44} />
        <Wordmark />
      </div>
      <h1 className="m-0 mb-3 text-3xl">Every blanket promised once.</h1>
      <p className="mb-4 text-ice-muted">
        Winter donation drives run on chat threads and spreadsheets, so two volunteers chase the
        same bundle and shelters change their needs mid-route. The Blanket Run keeps stock honest: a
        claim either wins or is told, instantly, that it was too slow.
      </p>
      <ul className="m-0 grid list-none gap-1.5 p-0 text-sm text-ice-muted">
        <li>• See what each collection point holds and what shelters have asked for.</li>
        <li>• Claim a bundle; the database guarantees only one volunteer gets it.</li>
        <li>• If a shelter changes its needs mid-route, you get a redirect, not a dead end.</li>
      </ul>
      <p className="mt-5 text-xs text-ice-muted">
        Demo data: every organisation and person here is fictional. New here? Choose “Create
        Account” and sign up with your email.
      </p>
    </div>
  )
}

function SetupNotice() {
  return (
    <div className="mx-auto max-w-lg p-6">
      <Callout title="Backend not connected">
        This build has no <code>amplify_outputs.json</code>. Run <code>npx ampx sandbox</code> to
        deploy the backend and generate it, then restart the dev server.
      </Callout>
    </div>
  )
}

/** Sign-in screen layout: mission panel on the left, Cognito form on the right. */
function SignInLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh items-center gap-10 px-6 py-10 md:grid-cols-2 md:px-16">
      <Welcome />
      <div>{children}</div>
    </div>
  )
}

function Gate({ children }: { children: ReactNode }) {
  const { authStatus } = useAuthenticator((ctx) => [ctx.authStatus])
  if (authStatus === 'authenticated') return <>{children}</>
  if (authStatus === 'configuring') return null
  return (
    <SignInLayout>
      <Authenticator />
    </SignInLayout>
  )
}

export function AuthGate({ children }: { children: ReactNode }) {
  if (!isAmplifyConfigured) return <SetupNotice />
  return (
    <Authenticator.Provider>
      <Gate>{children}</Gate>
    </Authenticator.Provider>
  )
}
