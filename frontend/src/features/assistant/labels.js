/** Arabic labels for the assistant workspace's enums (mirrors AssistantService on the backend). */
export const NOTE_KINDS = {
  CALL_PARENT: 'اتصال بولي الأمر',
  ABSENCE: 'متابعة غياب',
  ACADEMIC: 'مستوى دراسي',
  BEHAVIOR: 'سلوك',
  GENERAL: 'ملاحظة عامة',
}

/** `tone` is a Tag tone; the label always carries the meaning. */
export const PRIORITIES = {
  HIGH: { label: 'عالية', tone: 'danger' },
  NORMAL: { label: 'عادية', tone: 'neutral' },
  LOW: { label: 'منخفضة', tone: 'brand' },
}

export const TASK_STATUSES = {
  TODO: { label: 'لم تبدأ', tone: 'neutral' },
  DOING: { label: 'جارية', tone: 'brand' },
  DONE: { label: 'تمت', tone: 'success' },
}

/** Server dates arrive as yyyy-MM-dd; show them the way the rest of the app does. */
export const dayLabel = (iso) => {
  if (!iso) return ''
  try {
    return new Date(`${iso}T00:00:00`).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })
  } catch {
    return iso
  }
}
