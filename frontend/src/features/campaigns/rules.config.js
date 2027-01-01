/** What can set off an automatic notification, in the admin's words. */
export const TRIGGERS = {
  STUDENT_ABSENT: 'عند غياب الطالب',
  LOW_SCORE: 'عند انخفاض الدرجة',
  HOMEWORK_MISSED: 'عند عدم تسليم الواجب',
  RISK_ESCALATED: 'عند التراجع الدراسي',
  INSTALLMENT_DUE: 'عند استحقاق قسط',
}

/** The variables a custom message may use, per trigger. */
export const PLACEHOLDERS = {
  STUDENT_ABSENT: '{{name}}, {{course}}',
  LOW_SCORE: '{{name}}, {{title}}, {{percent}}',
  HOMEWORK_MISSED: '{{name}}, {{title}}, {{count}}',
  RISK_ESCALATED: '{{name}}, {{level}}, {{reasons}}',
  INSTALLMENT_DUE: '{{name}}, {{amount}}, {{dueDate}}',
}
export const DEFAULT_PLACEHOLDERS = '{{name}}'

export const NAME_MAX = 120
export const TEMPLATE_MAX = 1000
export const RULE_CHANNELS = [
  { key: 'IN_APP', label: 'داخل المنصة' },
  { key: 'WHATSAPP', label: 'واتساب' },
  { key: 'SMS', label: 'رسالة نصية' },
  { key: 'EMAIL', label: 'بريد إلكتروني' },
  { key: 'PUSH', label: 'إشعار على الموبايل' },
]
export const channelLabel = (key) => RULE_CHANNELS.find((c) => c.key === key)?.label || key
export const splitChannels = (channels) => (channels || '').split(',').map((c) => c.trim()).filter(Boolean)

/** What is wrong with each field of a rule, the same checks the server makes. Empty when it can be saved. */
export function ruleProblems(form) {
  const problems = {}
  if (!form.name.trim()) problems.name = 'اكتب اسم القاعدة'
  if (form.threshold !== '' && !(Number(form.threshold) >= 0)) problems.threshold = 'الحد لازم يكون رقم صفر أو أكتر'
  if (!form.channels.length) problems.channels = 'اختار قناة واحدة على الأقل'
  if (!form.notifyParent && !form.notifyTeacher) problems.audience = 'اختار مين يوصله التنبيه'
  return problems
}

export const blankRule = () => ({
  name: '', triggerType: 'STUDENT_ABSENT', threshold: '', channels: ['IN_APP', 'WHATSAPP'],
  notifyParent: true, notifyTeacher: false, active: true, template: '',
})

export const ruleToForm = (rule) => ({
  name: rule.name, triggerType: rule.triggerType, threshold: rule.threshold ?? '', channels: splitChannels(rule.channels),
  notifyParent: rule.notifyParent, notifyTeacher: rule.notifyTeacher, active: rule.active, template: rule.template || '',
})

export const ruleBody = (form) => ({
  ...form, name: form.name.trim(), channels: form.channels.join(','), threshold: form.threshold === '' ? null : Number(form.threshold), template: form.template.trim() || null,
})
