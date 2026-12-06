function SearchBar({ value, onChange, placeholder = 'Search reviews...', label = 'Search' }) {
  return (
    <label className="editorial-search">
      <span aria-hidden="true" className="editorial-search__icon">
        <svg viewBox="0 0 24 24">
          <circle cx="10.8" cy="10.8" r="6.3" />
          <path d="m15.5 15.5 4.3 4.3" />
        </svg>
      </span>
      <span className="sr-only">{label}</span>
      <input
        aria-label={label}
        className="editorial-search__input"
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        type="search"
        value={value}
      />
    </label>
  )
}

export default SearchBar
