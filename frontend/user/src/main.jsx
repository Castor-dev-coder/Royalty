import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'

// Start every browser launch signed out. Login remains available for the
// current session, but an old demo account cannot automatically reappear
// after restarting the frontend.
// One-time cleanup of legacy demo keys left behind by older builds
// (royalty-appointments, royalty-reviews, …). The only royalty-* keys the
// app keeps are the non-secret auth hint and the theme preference.
for (const key of Object.keys(localStorage)) {
  if (key.startsWith('royalty-') && key !== 'royalty-auth-hint' && key !== 'royalty-theme') {
    localStorage.removeItem(key)
  }
}

// Production only: the service worker serves the static outage page when a
// navigation fails because the network or the host is unreachable. It never
// registers in dev, so Vite's dev server and HMR stay untouched.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
      /* the app works fine without the offline shell */
    })
  })
}

// Friendly notice for anyone who opens DevTools. This is theater, not a
// control: shipped frontend code is public by necessity (the browser must
// run it), and real security lives server-side — authenticated API rules
// and env secrets that never reach the bundle. Nothing here blocks anyone;
// it just says hello.
if (import.meta.env.PROD) {
  console.log(
    '%cROYALTY DEV TEAM',
    'color:#c5a15b;font-size:20px;font-weight:bold;',
  )
  console.log(
    '%cSnooping around? Respect the hustle. There are no secrets in this code — sessions, payments, and permissions are enforced by our API, and VITE_ variables are public by design.',
    'color:#8a7d6b;font-size:12px;',
  )
  let greeted = false
  const glance = () => {
    const docked =
      window.outerWidth - window.innerWidth > 160 ||
      window.outerHeight - window.innerHeight > 160
    if (docked && !greeted) {
      greeted = true
      console.log(
        '%cWe see you inspecting. Nice try — the API is secured there too.',
        'color:#c5a15b;font-size:13px;font-weight:bold;',
      )
    }
  }
  window.addEventListener('resize', glance)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
)