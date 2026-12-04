import { Bell, Mail, MessageCircle, Smartphone } from 'lucide-react'

export const AUDIENCES = [
  { value: 'ALL', label: 'الجميع' },
  { value: 'STUDENTS', label: 'الطلاب' },
  { value: 'TEACHERS', label: 'المدرسون' },
  { value: 'PARENTS', label: 'أولياء الأمور' },
]

export const audienceLabel = (key) => AUDIENCES.find((a) => a.value === key)?.label || key

/** `locked` channels are always on: in-app delivery is the guaranteed minimum. */
export const CHANNELS = [
  { key: 'IN_APP', label: 'داخل المنصة', icon: Bell, locked: true },
  { key: 'WHATSAPP', label: 'واتساب', icon: MessageCircle },
  { key: 'SMS', label: 'رسالة نصية', icon: Smartphone },
  { key: 'EMAIL', label: 'بريد إلكتروني', icon: Mail },
]

export const blankCampaign = () => ({ title: '', body: '', audience: 'ALL', channels: ['IN_APP'] })
