import { SITE } from '../../../lib/seo'

/** Lessons shown per teacher at first, and at most on this page; the rest are in the teacher's own space. */
export const FIRST_ITEMS = 3
export const MAX_ITEMS = 6
export const count = (n) => Number(n || 0).toLocaleString('ar-EG')
export const memberName = (m) => m.name || `مدرس ${m.subject}`

/** A member's videos: their intro first, then what their linked teacher space has published. */
export function memberVideos(m) {
  return [
    ...(m.introVideoUrl ? [{ title: `تعرّف على ${memberName(m)}`, url: m.introVideoUrl, poster: '', category: 'فيديو تعريفي' }] : []),
    ...(m.teacher?.videos || []),
  ]
}

/** Each course shows with the teacher's preview video of the same name (if any); videos without a course follow. */
export function memberItems(m) {
  const videos = memberVideos(m)
  const courses = m.teacher?.courses || []
  const byTitle = new Map(videos.map((v) => [v.title, v]))
  return [
    ...courses.map((c) => ({ key: `c${c.id}`, title: c.title, year: c.year || c.grade, description: c.description,
      cover: c.coverUrl || byTitle.get(c.title)?.poster, price: c.price, finalPrice: c.finalPrice, preview: byTitle.get(c.title) })),
    ...videos.filter((v) => !courses.some((c) => c.title === v.title)).map((v, k) => ({ key: `v${k}`, title: v.title, year: v.category,
      description: v.description, cover: v.poster, preview: v })),
  ]
}

/** Only what is really there: linked teachers' published videos and courses, plus intro videos. */
export function bundleTotals(members) {
  const videos = members.reduce((n, m) => n + memberVideos(m).length, 0)
  const courses = members.reduce((n, m) => n + (m.teacher?.courses?.length || 0), 0)
  return { videos, courses, summary: [[members.length, 'مدرسين'], [videos, 'فيديو'], [courses, 'كورس']].filter(([n]) => n > 0) }
}

export const bundleJsonLd = (bundle) => {
  const price = Number(bundle.price || 0)
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: bundle.name,
    ...(bundle.description || bundle.tagline ? { description: bundle.description || bundle.tagline } : {}),
    url: `${SITE.url}/packages/${bundle.slug}`,
    provider: { '@type': 'Organization', name: SITE.name, url: SITE.url },
    ...(price > 0 ? { offers: { '@type': 'Offer', price, priceCurrency: 'EGP', url: `${SITE.url}/packages/${bundle.slug}/checkout` } } : {}),
  }
}
