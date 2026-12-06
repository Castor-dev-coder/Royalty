function pageWindow(page, pageCount) {
  if (pageCount <= 5) {
    return Array.from({ length: pageCount }, (_, index) => index + 1)
  }
  const start = Math.min(Math.max(page - 2, 1), pageCount - 4)
  return Array.from({ length: 5 }, (_, index) => start + index)
}

// Client-side list pagination: Previous/Next plus a numbered page window.
// Collapses to a compact "Page X of Y" control on very narrow screens.
function Pagination({ page, pageCount, onChange, totalItems }) {
  if (pageCount <= 1) return null

  const pages = pageWindow(page, pageCount)

  return (
    <nav aria-label="Pagination" className="reviews-pagination">
      <div className="reviews-pagination__controls">
        <button
          aria-label="Previous page"
          className="reviews-pagination__step"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          type="button"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span className="reviews-pagination__step-label">Prev</span>
        </button>

        <ol className="reviews-pagination__pages">
          {pages.map((pageNumber) => (
            <li key={pageNumber}>
              <button
                aria-current={pageNumber === page ? 'page' : undefined}
                aria-label={`Page ${pageNumber}${pageNumber === page ? ', current page' : ''}`}
                className="reviews-pagination__page"
                onClick={() => onChange(pageNumber)}
                type="button"
              >
                {pageNumber}
              </button>
            </li>
          ))}
        </ol>

        <button
          aria-label="Next page"
          className="reviews-pagination__step"
          disabled={page >= pageCount}
          onClick={() => onChange(page + 1)}
          type="button"
        >
          <span className="reviews-pagination__step-label">Next</span>
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>

      <p aria-live="polite" className="reviews-pagination__meta">
        Page {page} of {pageCount}
        {typeof totalItems === 'number' ? ` · ${totalItems} total` : ''}
      </p>
    </nav>
  )
}

export default Pagination
