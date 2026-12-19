import { render, screen } from '@testing-library/react'
import { BundleTag } from '../brand/BundleTag'
import { Button } from './Button'
import { Callout } from './Callout'
import { ProgressBar } from './ProgressBar'

describe('ui primitives', () => {
  it('disables a pending button and marks it busy', () => {
    render(<Button pending>Claim</Button>)
    const btn = screen.getByRole('button', { name: 'Claim' })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute('aria-busy', 'true')
  })

  it('announces callouts as alerts with a reference id', () => {
    render(
      <Callout title="Too slow, Ravi" requestId="req-1">
        Asha just claimed B-301.
      </Callout>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Reference: req-1')
  })

  it('describes the need bar in text', () => {
    render(<ProgressBar delivered={5} reserved={3} remaining={12} />)
    expect(
      screen.getByRole('img', { name: /5 delivered, 3 reserved, 12 still needed/ }),
    ).toBeInTheDocument()
  })

  it('pairs the stamp with visible card text', () => {
    render(
      <BundleTag
        code="B-104"
        meta="5 blankets · Cinderfold → Kestrel"
        stamp={{ tone: 'claimed', label: 'Claimed · Asha' }}
      />,
    )
    expect(screen.getByText('Claimed · Asha')).toBeInTheDocument()
    expect(screen.getByText('B-104')).toBeInTheDocument()
  })
})
