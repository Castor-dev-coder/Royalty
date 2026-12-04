import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      return undefined
    }

    let cancelled = false
    let observer
    let timer
    const id = hash.slice(1)

    function scrollToTarget() {
      const target = document.getElementById(id)
      if (!target) return false
      target.scrollIntoView()
      return true
    }

    // A lazy route can commit its hash target after this effect runs. Reset to
    // the top first, then wait for the target instead of leaving the previous
    // page's scroll position in place.
    if (!scrollToTarget()) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      observer = new MutationObserver(() => {
        if (!cancelled && scrollToTarget()) observer.disconnect()
      })
      observer.observe(document.body, { childList: true, subtree: true })
      timer = setTimeout(() => observer.disconnect(), 4000)
    }

    return () => {
      cancelled = true
      observer?.disconnect()
      clearTimeout(timer)
    }
  }, [pathname, hash])

  return null
}

export default ScrollToTop
