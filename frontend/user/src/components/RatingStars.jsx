import { useId } from 'react'

function StarShape({ fill = '#403a34', gradientId }) {
  return (
    <svg aria-hidden="true" className="size-full" viewBox="0 0 24 24">
      <path
        d="M12 1.7 14.9 8.2 22 8.9 16.7 13.8 18.4 21 12 17.2 5.6 21 7.3 13.8 2 8.9 9.1 8.2 12 1.7Z"
        fill={gradientId ? `url(#${gradientId})` : fill}
        stroke="#d4b45c"
        strokeWidth="0.7"
      />
    </svg>
  )
}

/** Read-only star row. `value` is 0–5 and half stars are drawn at ≥ .5. */
function RatingStars({ value, className = 'size-3.75', label }) {
  const gradientId = useId().replace(/:/g, '')
  const numericValue = Math.min(5, Math.max(0, Number(value) || 0))
  const fullStars = Math.floor(numericValue)
  const hasHalfStar = numericValue - fullStars >= 0.5
  const accessibleLabel = label ?? `${numericValue.toFixed(1)} out of 5 stars`

  return (
    <span
      aria-label={accessibleLabel}
      className="inline-flex items-center gap-0.5 align-middle"
      role="img"
    >
      {Array.from({ length: 5 }, (_, index) => {
        if (index < fullStars) {
          return (
            <span className={className} key={`full-${index}`}>
              <StarShape fill="#d4b45c" />
            </span>
          )
        }
        if (index === fullStars && hasHalfStar) {
          return (
            <span className={className} key={`half-${index}`}>
              <svg aria-hidden="true" className="size-full" viewBox="0 0 24 24">
                <defs>
                  <linearGradient id={gradientId}>
                    <stop offset="50%" stopColor="#d4b45c" />
                    <stop offset="50%" stopColor="#403a34" />
                  </linearGradient>
                </defs>
                <path
                  d="M12 1.7 14.9 8.2 22 8.9 16.7 13.8 18.4 21 12 17.2 5.6 21 7.3 13.8 2 8.9 9.1 8.2 12 1.7Z"
                  fill={`url(#${gradientId})`}
                  stroke="#d4b45c"
                  strokeWidth="0.7"
                />
              </svg>
            </span>
          )
        }
        return (
          <span className={className} key={`empty-${index}`}>
            <StarShape />
          </span>
        )
      })}
    </span>
  )
}

export default RatingStars
