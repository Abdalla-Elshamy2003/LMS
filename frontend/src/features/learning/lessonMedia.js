import { fileUrl } from '../../lib/api'

/** The address a lesson material can be opened from, or '' when it has none the browser may follow. */
export function mediaUrl(material) {
  if (material?.fileKey) return fileUrl(material.fileKey)
  // Videos the platform itself serves (e.g. the demo package's lessons) are same-origin paths.
  if (/^\/videos\/[\w.-]+\.mp4$/.test(material?.url || '')) return material.url
  try {
    const u = new URL(material?.url)
    return ['https:', 'http:'].includes(u.protocol) ? u.href : ''
  } catch {
    return ''
  }
}

export const isVideo = (m) => m.type === 'VIDEO'
export const attachments = (materials) => materials.filter((m) => !isVideo(m))
