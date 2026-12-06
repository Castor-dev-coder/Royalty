// Hybrid auth client: the access token lives IN MEMORY only; the refresh
// token is an httpOnly cookie the browser carries with credentials: 'include'.
// A non-secret localStorage hint prevents anonymous visitors from firing a
// doomed refresh on every page load. Tokens are never logged or persisted.

import { noteFailure, noteResponse } from './outage.js'

// Dev defaults to the local backend; production builds use same-origin
// relative calls so the Vercel /api rewrite (frontend/vercel.json) routes
// them to the deployed API and the CSP `connect-src 'self'` allows it.
const BASE = (import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://localhost:3000')).replace(/\/+$/, '')
const HINT_KEY = 'royalty-auth-hint'

let memoryToken = null
let memoryUser = null
// Outcome of the most recent silent refresh: 'unauthorized' (invalid/expired)
// or 'transient' (network/5xx/CSRF) — drives the FE-01 session rule.
let lastRefreshFailure = null

export class ApiError extends Error {
  constructor({ kind, status, code, message, details }) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.code = code
    this.details = details
  }
}

export class NetworkError extends ApiError {
  constructor(message = 'Cannot reach the server. Check your connection and try again.') {
    super({ kind: 'network', status: 0, code: 'NETWORK_ERROR', message })
    this.name = 'NetworkError'
  }
}

export class ValidationError extends ApiError {
  constructor(message = 'Some fields need attention.', details) {
    super({ kind: 'validation', status: 400, code: 'VALIDATION_ERROR', message, details })
    this.name = 'ValidationError'
  }
}

/** 401 (unauthenticated) or 403 (no access) — `kind` tells them apart. */
export class AuthError extends ApiError {
  constructor(kind, status, code, message) {
    super({ kind, status, code, message })
    this.name = 'AuthError'
  }
}

export class ConflictError extends ApiError {
  constructor(message = 'That conflicts with the current state.', code = 'CONFLICT') {
    super({ kind: 'conflict', status: 409, code, message })
    this.name = 'ConflictError'
  }
}

export class ServerError extends ApiError {
  constructor(status, message = 'The server had a problem. Try again shortly.', code) {
    super({ kind: 'server', status, code, message })
    this.name = 'ServerError'
  }
}

// --- public catalogue cache (stale-while-revalidate, in memory) ----------
// Services, the team roster, and the public gallery are account-independent:
// re-entering a view serves them from memory instead of refetching, and past
// the fresh window the stale value is served once more while a background
// revalidation runs. Account-scoped data (profile) never enters this cache.
// Everything here is dropped on sign-out and account switch.
const PUBLIC_TTL_MS = 60_000
const publicCache = new Map()

function fetchPublicCached(path) {
  const hit = publicCache.get(path)
  const now = Date.now()
  if (hit) {
    if (now - hit.at < PUBLIC_TTL_MS) return Promise.resolve(hit.value)
    // Stale: answer immediately, revalidate quietly behind the caller.
    void apiFetch(path)
      .then((value) => {
        publicCache.set(path, { value, at: Date.now() })
      })
      .catch(() => {})
    return Promise.resolve(hit.value)
  }
  return apiFetch(path).then((value) => {
    publicCache.set(path, { value, at: Date.now() })
    return value
  })
}

/** Drops cached catalogue data — everything, or one path prefix. */
export function invalidatePublicCache(prefix = '') {
  for (const key of [...publicCache.keys()]) {
    if (key.startsWith(prefix)) publicCache.delete(key)
  }
}

// --- in-memory session (tokens are never written to web storage) ------------

export function setSession({ user, accessToken }) {
  memoryUser = user
  memoryToken = accessToken
  try {
    localStorage.setItem(HINT_KEY, '1')
  } catch {
    /* the hint is optional */
  }
}

export function getSessionUser() {
  return memoryUser
}

export function getAccessToken() {
  return memoryToken
}

export function clearSession() {
  memoryUser = null
  memoryToken = null
  // Account-switch hygiene: no cached catalogue value may survive into the
  // next user's session.
  invalidatePublicCache()
  try {
    localStorage.removeItem(HINT_KEY)
  } catch {
    /* ignore */
  }
}

export function hasAuthHint() {
  try {
    return localStorage.getItem(HINT_KEY) === '1'
  } catch {
    return false
  }
}

export function lastRefreshOutcome() {
  return lastRefreshFailure
}

export function displayNameFor(email) {
  return (
    String(email || '')
      .split('@')[0]
      .replace(/[._-]/g, ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Guest'
  )
}

/** Reads the JWT claims (no verification — the server already verified). */
function decodeJwt(token) {
  try {
    return JSON.parse(atob(String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
  } catch {
    return null
  }
}

// --- request core -----------------------------------------------------------

// An aborted request is the caller's own cancellation — never an outage
// signal, and never a session verdict.
function isAbortError(error) {
  return error?.name === 'AbortError' || error?.code === 20
}

function errorFromResponse(status, payload) {
  const error = payload && typeof payload === 'object' ? payload.error : null
  const message = (error && error.message) || undefined
  const code = (error && error.code) || undefined
  const details = (error && error.details) || undefined
  if (status === 400) return new ValidationError(message, details)
  if (status === 401) return new AuthError('unauthenticated', 401, code, message || 'Please sign in to continue.')
  if (status === 403) return new AuthError('no-access', 403, code, message || 'Your account does not have access to this.')
  if (status === 409) return new ConflictError(message, code)
  return new ServerError(status, message, code)
}

/**
 * Silent refresh against the httpOnly cookie. Returns true when a new access
 * token is in memory; records WHY it failed for the FE-01 rule.
 *
 * Single-flight: refresh tokens rotate on use, so two concurrent refreshes
 * (e.g. the silent restore plus a 401-triggered retry on the same page load)
 * would spend each other's one-time token. Callers share one in-flight call.
 */
let refreshInFlight = null

export function tryRefresh() {
  if (refreshInFlight) return refreshInFlight
  refreshInFlight = performRefresh().finally(() => {
    refreshInFlight = null
  })
  return refreshInFlight
}

async function performRefresh() {
  lastRefreshFailure = null
  let response
  try {
    response = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-Auth-Mode': 'cookie' },
    })
  } catch {
    lastRefreshFailure = 'transient'
    noteFailure()
    return false
  }
  if (!response.ok) {
    lastRefreshFailure = response.status === 401 ? 'unauthorized' : 'transient'
    if (response.status >= 500) noteFailure()
    else noteResponse()
    return false
  }
  const payload = await response.json().catch(() => null)
  const accessToken = payload && typeof payload === 'object' ? payload.data?.accessToken ?? payload.accessToken : null
  if (typeof accessToken !== 'string' || accessToken === '') {
    lastRefreshFailure = 'transient'
    return false
  }
  memoryToken = accessToken
  const claims = decodeJwt(accessToken)
  if (claims) {
    memoryUser = { id: claims.sub, email: claims.email, role: claims.role, name: displayNameFor(claims.email) }
  }
  try {
    localStorage.setItem(HINT_KEY, '1')
  } catch {
    /* ignore */
  }
  noteResponse()
  return true
}

export async function apiFetch(path, { method = 'GET', body, headers = {}, retryOn401 = true } = {}) {
  const doFetch = () =>
    fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(memoryToken ? { Authorization: `Bearer ${memoryToken}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

  let response
  try {
    response = await doFetch()
  } catch (error) {
    // A transport failure is never a session verdict (FE-01: never clear).
    lastRefreshFailure = 'transient'
    if (!isAbortError(error)) noteFailure()
    throw new NetworkError()
  }
  if (response.status >= 500) noteFailure()
  else noteResponse({ content: method === 'GET' && !path.startsWith('/auth') && response.ok })

  // Protected-call 401: silently refresh once, then retry the call once.
  if (response.status === 401 && retryOn401 && !path.startsWith('/auth/')) {
    const refreshed = await tryRefresh()
    if (refreshed) {
      try {
        response = await doFetch()
      } catch (error) {
        lastRefreshFailure = 'transient'
        if (!isAbortError(error)) noteFailure()
        throw new NetworkError()
      }
      if (response.status >= 500) noteFailure()
      else noteResponse({ content: method === 'GET' && !path.startsWith('/auth') && response.ok })
    }
  }

  const notModified = response.status === 304
  if (notModified) return null
  if (response.status === 204) return null
  let payload
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  if (response.ok) return payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload
  throw errorFromResponse(response.status, payload)
}

// --- endpoints --------------------------------------------------------------

export function loginRequest(email, password, rememberMe = false) {
  return apiFetch('/auth/login', {
    method: 'POST',
    body: { email, password, ...(rememberMe ? { rememberMe: true } : {}) },
    headers: { 'X-Auth-Mode': 'cookie' },
    retryOn401: false,
  })
}

/**
 * Google Identity Services sign-in (customer app only): exchanges a Google ID
 * token for the same hybrid session as password login (httpOnly refresh cookie
 * + in-memory access token). 200/201 -> { id, email, role, accessToken, created }.
 */
export function googleAuthRequest(idToken, rememberMe = true) {
  return apiFetch('/auth/google', {
    method: 'POST',
    body: { idToken, ...(rememberMe ? { rememberMe: true } : {}) },
    headers: { 'X-Auth-Mode': 'cookie' },
    retryOn401: false,
  })
}

/**
 * Issues a single-use nonce for Google Identity Services; the value must be
 * passed to GIS so it comes back inside the ID token. -> { nonce, expiresAt }.
 */
export function fetchGoogleNonce() {
  return apiFetch('/auth/google/nonce', { method: 'POST', retryOn401: false })
}

export async function logoutRequest() {
  try {
    await apiFetch('/auth/logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-Auth-Mode': 'cookie' },
      retryOn401: false,
    })
  } catch {
    // Local sign-out must complete even when the server is unreachable.
  }
  clearSession()
}

export function fetchServices() {
  return fetchPublicCached('/services?limit=100')
}

export function fetchReviewList({ page = 1, limit = 6 } = {}) {
  return fetchPublicCached(`/reviews?page=${page}&limit=${limit}`)
}

/** Public team roster for the About page (no auth, never email/phone). */
export function fetchTeam() {
  return fetchPublicCached('/staff/team')
}

export function fetchMyCustomer() {
  return apiFetch('/customers/me')
}

export function updateCustomer(customerId, payload) {
  return apiFetch(`/customers/${customerId}`, { method: 'PATCH', body: payload })
}

// --- FE-01: what a 401 on a protected call means ----------------------------

/**
 * FE-01 session rule, evaluated after the refresh-retry path has run:
 *  - role known from login is not CUSTOMER  -> wrong-role denial, keep session
 *  - silent refresh failed with 401         -> token invalid/expired, clear
 *  - network errors / 5xx / CSRF failures   -> never clear
 *  - refresh succeeded but the call stayed 401 -> the token is fine, keep
 * Returns 'clear' or 'keep'.
 */
export async function sessionDispositionAfter401(role) {
  if (role && role !== 'CUSTOMER') return 'keep'
  return lastRefreshFailure === 'unauthorized' ? 'clear' : 'keep'
}
