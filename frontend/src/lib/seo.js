import { useEffect } from 'react'

export const SITE = {
  name: 'دروس',
  url: 'https://droos.com.co',
  tagline: 'مدرسينك وكورساتك في مكان واحد',
  description: 'دروس — مدرسينك وكورساتك في مكان واحد: فيديو محمي، امتحانات، حضور بالـ QR، ومتابعة ولي الأمر.',
  image: '/brand/og-image.png',
}

const upsert = (selector, create, apply) => {
  let node = document.head.querySelector(selector)
  if (!node) { node = create(); document.head.appendChild(node) }
  apply(node)
  return node
}
const setMeta = (attr, key, content) =>
  upsert(`meta[${attr}="${key}"]`, () => document.createElement('meta'), (n) => { n.setAttribute(attr, key); n.setAttribute('content', content) })

/**
 * Sets the document title, description, canonical link and social tags for the current page.
 * Public pages pass their own title and description; signed-in screens pass `noindex`.
 * An optional `jsonLd` object is published as structured data and removed when the page unmounts.
 */
export function usePageMeta({ title, description = SITE.description, path, image = SITE.image, noindex = false, jsonLd } = {}) {
  const jsonLdText = jsonLd ? JSON.stringify(jsonLd) : ''
  useEffect(() => {
    const fullTitle = title ? `${title} | ${SITE.name}` : `${SITE.name} | ${SITE.tagline}`
    const url = `${SITE.url}${path ?? window.location.pathname}`
    document.title = fullTitle
    setMeta('name', 'description', description)
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow')
    setMeta('property', 'og:title', fullTitle)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:url', url)
    setMeta('property', 'og:image', image.startsWith('http') ? image : `${SITE.url}${image}`)
    setMeta('name', 'twitter:title', fullTitle)
    setMeta('name', 'twitter:description', description)
    upsert('link[rel="canonical"]', () => document.createElement('link'), (n) => { n.setAttribute('rel', 'canonical'); n.setAttribute('href', url) })

    if (!jsonLdText) return
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.dataset.page = 'true'
    script.textContent = jsonLdText
    document.head.appendChild(script)
    return () => script.remove()
  }, [title, description, path, image, noindex, jsonLdText])
}
