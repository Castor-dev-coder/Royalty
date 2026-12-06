function CategoryFilter({ categories, activeCategory, onSelect }) {
  return (
    <div className="category-filter">
      {categories.map((category) => {
        const isActive = activeCategory === category

        return (
          <button
            aria-pressed={isActive}
            className={`category-filter__button${isActive ? ' is-active' : ''}`}
            key={category}
            onClick={() => onSelect(category)}
            type="button"
          >
            {category}
          </button>
        )
      })}
    </div>
  )
}

export default CategoryFilter
