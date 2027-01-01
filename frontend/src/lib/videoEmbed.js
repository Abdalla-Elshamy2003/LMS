const hostOf = (raw) => { try { return new URL(raw).hostname.toLowerCase().replace(/^(www|m)\./, '') } catch { return '' } }
const under = (host, domain) => host === domain || host.endsWith(`.${domain}`)

/** YouTube/Vimeo links need their embed form; anything else is played as a direct file (returns null). */
export function embedUrl(raw) {
  const host = hostOf(raw)
  if (!host) return null
  const u = new URL(raw)
  const parts = u.pathname.split('/').filter(Boolean)
  if (host === 'youtu.be') return youtube(parts[0])
  if (under(host, 'youtube.com') || host === 'youtube-nocookie.com')
    return youtube(u.searchParams.get('v') || (['embed', 'shorts', 'live', 'v'].includes(parts[0]) ? parts[1] : null))
  if (under(host, 'vimeo.com')) {
    const at = parts.findLastIndex((p) => /^\d+$/.test(p))
    if (at < 0) return null
    // An unlisted video's link carries a second code; without it Vimeo refuses to play.
    const code = u.searchParams.get('h') || (/^[0-9a-f]{6,}$/i.test(parts[at + 1] || '') ? parts[at + 1] : null)
    return `https://player.vimeo.com/video/${parts[at]}${code ? `?h=${code}` : ''}`
  }
  return null
}

const youtube = (id) => (/^[\w-]{11}$/.test(id || '') ? `https://www.youtube-nocookie.com/embed/${id}` : null)

const FRAMED = ['youtube.com', 'youtube-nocookie.com', 'youtu.be', 'vimeo.com', 'vdocipher.com']

/** Whether our own player runs this lesson video, so it can be paused at a second (mirrors LessonCheckpointService.canPause). */
export function canPause(material) {
  if (material?.type !== 'VIDEO') return false
  if (material.videoAssetId || material.fileKey) return true
  return !!material.url && !FRAMED.some((d) => under(hostOf(material.url), d))
}
