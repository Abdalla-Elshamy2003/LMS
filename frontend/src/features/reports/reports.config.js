export const TERMS = [
  { key: 'month', label: 'شهري' },
  { key: 'T1', label: 'الفصل الأول' },
  { key: 'T2', label: 'الفصل الثاني' },
  { key: 'T3', label: 'الدور الصيفي' },
]

export const REPORT_STAFF_ROLES = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'TEACHER', 'ASSISTANT']

export const fmtReportDate = (v) => (v ? new Date(v).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo' }) : '—')
export const fmtReportTime = (v) => (v ? new Date(v).toLocaleTimeString('ar-EG', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' }) : '—')
