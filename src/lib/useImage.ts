import { useLayoutEffect, useState } from 'react'

// The picture at `url` for a canvas, once it can be drawn; undefined until then and when it
// cannot be loaded. It is decoded first, off the main thread, so that drawing it is quick.
export const useImage = (url: string): HTMLImageElement | undefined => {
  const [loaded, setLoaded] = useState<{ url: string; image: HTMLImageElement } | null>(null)

  useLayoutEffect(() => {
    if (!url) return
    let cancelled = false
    const show = () => {
      if (!cancelled) setLoaded({ url, image })
    }
    const image = document.createElement('img')
    // A picture that fails to decode here may still be drawn.
    image.onload = () => void image.decode().then(show, show)
    image.src = url
    return () => {
      cancelled = true
    }
  }, [url])

  return loaded?.url === url ? loaded.image : undefined
}
