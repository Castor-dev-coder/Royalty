import { useEffect, useRef, useState } from 'react'
import { ThemeContext } from './theme-context.js'

const THEME_KEY = 'royalty-theme'

function initialTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    /* storage can be unavailable; fall through to the brand default */
  }
  return 'dark'
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* the live switch still works without persistence */
    }
  }, [theme])

  // Fade surfaces across the switch instead of snapping: tag the root for
  // ~450ms (CSS transitions colour properties only), then drop the tag.
  const transitionTimer = useRef(null)
  function applyTheme(next) {
    const root = document.documentElement
    root.classList.add('theme-switching')
    setTheme(next)
    window.clearTimeout(transitionTimer.current)
    transitionTimer.current = window.setTimeout(() => {
      root.classList.remove('theme-switching')
    }, 450)
  }

  function toggleTheme() {
    applyTheme(theme === 'dark' ? 'light' : 'dark')
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme: applyTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
