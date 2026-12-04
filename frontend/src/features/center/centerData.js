import { useResource } from '../../hooks/useResource'

/** The signed-in center's own record: name, phone, address, how fees are collected. */
export const useCenterProfile = () => useResource('/center/me')

/** Every group of the center with its teacher, days, hour, fee and head count. */
export const useCenterGroups = () => useResource('/center/groups')

/** "مستر أحمد · الفيزياء — السبت والثلاثاء ٤ م": how a group is named in every picker. */
export const groupLabel = (g) => `${g.teacherName} · ${g.subject} — ${g.daysLabel} ${g.timeLabel}`
