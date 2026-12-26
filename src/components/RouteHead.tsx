import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { SITE_URL, getPageSeo } from '../config/seo'

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

/** Keeps the title, description and canonical right as visitors move between pages without a reload. */
export function RouteHead() {
  const { pathname } = useLocation()
  useEffect(() => {
    const page = getPageSeo(pathname)
    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!page) {
      setMeta('name', 'robots', 'noindex, follow')
      canonical?.remove()
      return
    }
    const url = `${SITE_URL}${page.path}`
    document.title = page.title
    setMeta('name', 'robots', 'index, follow, max-image-preview:large')
    setMeta('name', 'description', page.description)
    setMeta('property', 'og:url', url)
    setMeta('property', 'og:title', page.title)
    setMeta('property', 'og:description', page.description)
    if (canonical) {
      canonical.href = url
    } else {
      const link = document.createElement('link')
      link.rel = 'canonical'
      link.href = url
      document.head.appendChild(link)
    }
  }, [pathname])
  return null
}
