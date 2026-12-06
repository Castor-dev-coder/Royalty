import { useCallback, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import Dialog from './Dialog.jsx'
import OutageHost from './OutageHost.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'
import Footer from './Footer.jsx'
import Navbar from './Navbar.jsx'
import { useAuth } from '../context/useAuth.jsx'
import { useToast } from '../context/useToast.jsx'

// Shared page chrome: sticky navbar and footer. Routes render their own
// content through <Outlet /> so the chrome stays mounted (and keeps
// working) across navigations and lazy loads.
function AppShell() {
  const { user, logout } = useAuth()
  const { showToast } = useToast()
  const location = useLocation()
  const navigate = useNavigate()

  // Signing out is destructive (drops the session), so it asks for
  // confirmation first and lands the user on Home once confirmed.
  const [confirmingSignOut, setConfirmingSignOut] = useState(false)

  const handleLogout = useCallback(() => {
    setConfirmingSignOut(true)
  }, [])

  const confirmSignOut = useCallback(async () => {
    setConfirmingSignOut(false)
    await logout()
    showToast('info', 'You have been signed out.')
    navigate('/')
  }, [logout, navigate, showToast])

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        onLogout={handleLogout}
        user={user}
      />
      <OutageHost />
      {/* Keyed wrapper replays the page entrance on every navigation. */}
      <div className="page-enter" key={location.pathname}>
        {/* Per-route boundary: keyed by pathname so navigation resets it. */}
        <ErrorBoundary key={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </div>
      <Footer user={user} />
      {confirmingSignOut && (
        <Dialog
          backdropClassName="bg-[rgba(0,0,0,0.78)] p-6 backdrop-blur-[5px] max-[680px]:p-3"
          labelledBy="signout-title"
          onClose={() => setConfirmingSignOut(false)}
          panelClassName="confirm-dialog-panel relative w-[min(100%,430px)] min-w-0 rounded-[9px] px-8 py-9 text-center"
        >
          <h2 className="confirm-dialog-panel__title m-0 font-(--serif) text-2xl" id="signout-title">
            Sign out?
          </h2>
          <p className="confirm-dialog-panel__copy mx-auto mt-3 max-w-sm text-[0.85rem] leading-[1.6]">
            Are you sure you want to sign out? You&apos;ll need to sign in again to manage your
            profile and settings.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              className="btn-pill min-h-[44px] min-w-[140px] flex-1 cursor-pointer rounded-full border border-[rgba(212,180,92,0.45)] px-5 text-[0.88rem] font-bold uppercase tracking-[0.12em] text-[#d5cdbf] transition-[background-color] duration-[180ms] hover:bg-[rgba(212,180,92,0.12)]"
              onClick={() => setConfirmingSignOut(false)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="btn-pill min-h-[44px] min-w-[140px] flex-1 cursor-pointer rounded-full border border-[var(--gold)] bg-[var(--gold)] px-5 text-[0.88rem] font-bold uppercase tracking-[0.12em] text-[#111] transition-[background-color] duration-[180ms] hover:bg-[var(--gold-bright)]"
              onClick={confirmSignOut}
              type="button"
            >
              Sign out
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}

export default AppShell
