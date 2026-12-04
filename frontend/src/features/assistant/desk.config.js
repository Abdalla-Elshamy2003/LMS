import { CalendarX2, ClipboardCheck, ClipboardList, FileQuestion, LifeBuoy, ListTodo, NotebookPen } from 'lucide-react'

/** The three sections of the assistant desk page. */
export const DESK_TABS = [
  { key: 'desk', label: 'مكتب اليوم', icon: ClipboardCheck },
  { key: 'tasks', label: 'المهام', icon: ListTodo },
  { key: 'notes', label: 'متابعة الطلاب', icon: NotebookPen },
]

/**
 * What is waiting today, in the order the desk shows it. `key` reads from `desk.counts`;
 * `to` opens another page, `tab` switches the desk section; `warnKey` is an overdue count shown beside the figure.
 */
export const DESK_COUNTS = [
  { key: 'homeworkToGrade', label: 'واجبات تنتظر التصحيح', short: 'واجبات للتصحيح', icon: ClipboardList, to: '/app/homework' },
  { key: 'examsToReview', label: 'امتحانات تنتظر المراجعة', short: 'امتحانات للمراجعة', icon: FileQuestion, to: '/app/exams' },
  { key: 'openSupport', label: 'استفسارات مفتوحة', short: 'استفسارات مفتوحة', icon: LifeBuoy, to: '/app/support' },
  { key: 'openTasks', label: 'مهام مفتوحة', short: 'مهام مفتوحة', icon: ListTodo, tab: 'tasks', warnKey: 'overdueTasks' },
  { key: 'followUpsDue', label: 'متابعات مستحقة', short: 'متابعات مستحقة', icon: NotebookPen, tab: 'notes' },
  { key: 'absentToday', label: 'غياب النهاردة', short: 'غياب النهاردة', icon: CalendarX2, to: '/app/attendance' },
]

export const TASK_FILTERS = [
  { value: 'OPEN', label: 'المفتوحة' },
  { value: 'TODO', label: 'لم تبدأ' },
  { value: 'DOING', label: 'جارية' },
  { value: 'DONE', label: 'تمت' },
  { value: 'ALL', label: 'الكل' },
]

export const matchesTaskFilter = (task, filter) => (filter === 'OPEN' ? task.status !== 'DONE' : filter === 'ALL' || task.status === filter)

export const BLANK_TASK = { title: '', details: '', priority: 'NORMAL', dueDate: '', studentId: '', courseId: '', assignedTo: '' }
export const BLANK_NOTE = { kind: 'GENERAL', body: '', followUpOn: '' }
export const BLANK_ASSISTANT = { fullName: '', email: '', phone: '', password: '' }

/** A compact button for a row of a list or table: still a 44px target. */
export const ROW_BTN = 'px-3.5 text-xs'
