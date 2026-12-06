import { useState } from 'react'

const fallbackImage = '/images/hero.jpg'

// Images are the frontend's genuinely asynchronous content. Until the file
// has loaded, the element shows the shimmer placeholder (.img-skeleton), so
// the layout stays stable and every image has a real loading state.
//
// The displayed source is derived from the `src` prop rather than copied into
// state: a carousel changes `src` on every slide, and a state copy would keep
// showing the first photo forever.
function SafeImage({ src, alt, ...props }) {
  const source = src || fallbackImage
  // The source that failed, and the source that finished loading. Comparing
  // them with the current source keeps both flags correct when `src` changes.
  const [failedSource, setFailedSource] = useState(null)
  const [loadedSource, setLoadedSource] = useState(null)
  const imageSource = failedSource === source ? fallbackImage : source
  const loaded = loadedSource === imageSource

  function handleError() {
    if (imageSource !== fallbackImage) setFailedSource(source)
  }

  const { className = '', onLoad, ...restProps } = props

  return (
    <img
      {...restProps}
      alt={alt}
      className={`${className}${loaded ? '' : ' img-skeleton'}`.trim()}
      draggable={false}
      onError={handleError}
      onLoad={(event) => {
        setLoadedSource(imageSource)
        onLoad?.(event)
      }}
      src={imageSource}
    />
  )
}

export default SafeImage
