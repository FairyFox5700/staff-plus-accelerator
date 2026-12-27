// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import ErrorBoundary from './ErrorBoundary'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

function Bomb({ explode }: { explode: boolean }) {
  if (explode) throw new Error('kaboom')
  return <p>safe content</p>
}

describe('ErrorBoundary', () => {
  it('renders children when nothing fails', () => {
    render(<ErrorBoundary><Bomb explode={false} /></ErrorBoundary>)
    expect(screen.getByText('safe content')).toBeTruthy()
  })

  it('shows an accessible recovery message instead of a blank page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<ErrorBoundary><Bomb explode /></ErrorBoundary>)
    expect(screen.getByRole('alert').textContent).toMatch(/something went wrong/i)
    expect(screen.getByRole('button', { name: /try again/i })).toBeTruthy()
  })

  it('recovers when the learner retries and the fault is gone', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let explode = true
    function Flaky() { return <Bomb explode={explode} /> }
    render(<ErrorBoundary><Flaky /></ErrorBoundary>)
    explode = false
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(screen.getByText('safe content')).toBeTruthy()
  })
})
