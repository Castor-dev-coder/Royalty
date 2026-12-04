// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import ScrollToTop from './ScrollToTop.jsx'

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  delete Element.prototype.scrollIntoView
})

describe('ScrollToTop', () => {
  it('scrolls to a hash target after navigating', async () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView

    render(
      <MemoryRouter initialEntries={['/start']}>
        <ScrollToTop />
        <Routes>
          <Route
            path="/start"
            element={<Link to="/target#team-heading">Meet the team</Link>}
          />
          <Route
            path="/target"
            element={<h2 id="team-heading">Meet the team</h2>}
          />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('link', { name: 'Meet the team' }))

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
  })
})
