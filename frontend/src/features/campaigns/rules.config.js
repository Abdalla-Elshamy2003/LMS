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

export const blankRule = () => ({
  name: '', triggerType: 'STUDENT_ABSENT', threshold: '', channels: 'IN_APP,WHATSAPP',
  notifyParent: true, notifyTeacher: false, active: true, template: '',
})

export const ruleToForm = (rule) => ({
  name: rule.name, triggerType: rule.triggerType, threshold: rule.threshold ?? '', channels: rule.channels,
  notifyParent: rule.notifyParent, notifyTeacher: rule.notifyTeacher, active: rule.active, template: rule.template || '',
})

export const ruleBody = (form) => ({
  ...form, threshold: form.threshold === '' ? null : Number(form.threshold), template: form.template || null,
})
