import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './auth-context.js'
import {
  clearSession,
  getSessionUser,
  hasAuthHint,
  lastRefreshOutcome,
  logoutRequest,
  tryRefresh,
} from '../lib/api.js'

// Hybrid auth: the access token lives in memory only (see lib/api.js) and the
// refresh token is an httpOnly cookie. On load, a non-secret hint flag turns
// on silent restoration so returning users see a loading state — never a
// signed-out flash — while anonymous visitors skip the refresh entirely.
// Sign-in itself is not offered right now (online booking is unreleased);
// existing sessions still restore and can use account pages / sign out.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [restoring, setRestoring] = useState(() => hasAuthHint())

  // Silent restore: exchange the httpOnly refresh cookie for an access token.
  useEffect(() => {
    if (!hasAuthHint()) return undefined
    let cancelled = false
    void (async () => {
      const ok = await tryRefresh()
      if (cancelled) return
      if (ok) {
        setUser(getSessionUser())
      } else if (lastRefreshOutcome() === 'unauthorized') {
        // Invalid/expired cookie: drop the hint so later visits stay quiet.
        clearSession()
      }
      setRestoring(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Adopts a refreshed user object into state (e.g. after a profile edit
  // saved a new name); the session itself is stored by lib/api.js.
  const login = useCallback((nextUser) => {
    setUser(nextUser)
  }, [])

  const logout = useCallback(async () => {
    await logoutRequest() // clears the httpOnly cookie and the in-memory session
    setUser(null)
  }, [])

  // FE-01 outcomes: 'clear' drops the (invalid) session; 'keep' does nothing
  // (the caller shows its own no-access or error state).
  const resolveAuthFailure = useCallback(async (disposition) => {
    if (disposition === 'clear') {
      clearSession()
      setUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      restoring,
      login,
      logout,
      resolveAuthFailure,
    }),
    [user, restoring, login, logout, resolveAuthFailure],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
