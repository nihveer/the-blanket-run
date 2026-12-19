import { Link } from 'react-router'
import { EmptyState } from '@/components/ui/EmptyState'

/** Route skeleton used until each screen is built in later phases. */
export function PlaceholderPage({ title, blurb }: { title: string; blurb: string }) {
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title" className="mt-2 mb-4 text-2xl text-ice">
        {title}
      </h1>
      <EmptyState title="Coming together">{blurb}</EmptyState>
    </section>
  )
}

export function NotFoundPage() {
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title" className="mt-2 mb-4 text-2xl text-ice">
        Page not found
      </h1>
      <EmptyState
        title="That route doesn't exist"
        action={
          <Link className="text-frost underline" to="/">
            Back to the dashboard
          </Link>
        }
      >
        Check the address, or head back to tonight's run.
      </EmptyState>
    </section>
  )
}
