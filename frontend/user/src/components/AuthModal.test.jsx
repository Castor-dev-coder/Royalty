// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import AuthModal from './AuthModal.jsx'

afterEach(() => cleanup())

describe('AuthModal', () => {
  it('does not show a preview or not-connected note to visitors', () => {
    render(
      <AuthModal onClose={vi.fn()} variant="login">
        <p>Sign in form</p>
      </AuthModal>,
    )

    expect(screen.getByText('Sign in form')).toBeTruthy()
    expect(screen.queryByText(/UI preview/i)).toBeNull()
    expect(screen.queryByText(/not connected/i)).toBeNull()
  })
})
