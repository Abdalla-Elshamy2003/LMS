import { Bell, Mail, MessageCircle, Smartphone } from 'lucide-react'

export const AUDIENCES = [
  { value: 'ALL', label: 'الجميع' },
  { value: 'STUDENTS', label: 'الطلاب' },
  { value: 'TEACHERS', label: 'المدرسون' },
  { value: 'PARENTS', label: 'أولياء الأمور' },
]

export const audienceLabel = (key) => AUDIENCES.find((a) => a.value === key)?.label || key

/** The server's limits. */
export const TITLE_MAX = 160
export const BODY_MAX = 2000

/** `locked` channels are always on: in-app delivery is the guaranteed minimum. */
export const CHANNELS = [
  { key: 'IN_APP', label: 'داخل المنصة', icon: Bell, locked: true },
  { key: 'WHATSAPP', label: 'واتساب', icon: MessageCircle },
  { key: 'SMS', label: 'رسالة نصية', icon: Smartphone },
  { key: 'EMAIL', label: 'بريد إلكتروني', icon: Mail },
]

/** The first thing wrong with a campaign as { field, message }, or null. */
export function campaignProblem(form) {
  if (!form.title.trim()) return { field: 'title', message: 'اكتب عنوان الحملة' }
  if (!form.body.trim()) return { field: 'body', message: 'اكتب نص الرسالة' }
  return null
}

/**
 * Each channel with what the server said about it for this audience: `off` when it is not connected, and `note`,
 * the short line under it. Until the answer arrives only the in-app channel can be used.
 */
export function channelStates(audience) {
  return CHANNELS.map((channel) => {
    if (channel.locked) return { ...channel, off: false, note: '' }
    const info = audience?.channels?.find((c) => c.channel === channel.key)
    if (!info) return { ...channel, off: true, note: '' }
    if (!info.enabled) return { ...channel, off: true, note: 'مش متفعّلة على المنصة' }
    return { ...channel, off: false, note: `${info.reachable.toLocaleString('ar-EG')} عندهم بيانات تواصل` }
  })
}

export const blankCampaign = () => ({ title: '', body: '', audience: 'ALL', channels: ['IN_APP'] })
