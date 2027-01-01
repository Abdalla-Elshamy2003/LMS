import { priceForm, priceProblem, priceValue } from '../../lib/price.js'

export const STAGES = ['ابتدائي', 'إعدادي', 'ثانوي']
export const MAX_IMAGE = 3 * 1024 * 1024
export const YEARS_LIST_ID = 'teacher-studio-years'
export const TEACHERS_LIST = '/app/control?tab=teachers'
export const IMAGE_SLOTS = { photo: 'صورة المدرس', cover: 'صورة الغلاف' }

export const blankTeacher = {
  name: '', subject: '', slug: '', phone: '', tagline: '', headline: '', description: '', aboutText: '',
  username: '', password: '', email: '', published: true,
}

/** The form's fields out of a loaded teacher; the password box always starts empty. */
export const teacherForm = (d) => ({
  name: d.name, subject: d.subject, slug: d.slug, phone: d.phone, tagline: d.tagline, headline: d.headline, description: d.description,
  aboutText: d.aboutText, username: d.username, password: '', email: d.email, published: d.published,
})

let draftKey = 0
export const blankCourse = () => ({
  key: `new-${++draftKey}`, title: '', subject: '', gradeLevel: 'ثانوي', grade: '', description: '', ...priceForm(null), discountPercent: 0,
  coverUrl: '', status: 'ACTIVE', students: 0,
})

// PUT /admin/courses answers with the control center's row, which calls the year "year".
export const asCourse = (c) => ({ ...c, key: `c-${c.id}`, grade: c.grade ?? c.year ?? '', ...priceForm(c.price), discountPercent: c.discountPercent ?? 0 })

export const coursePayload = (c) => ({
  title: c.title, subject: c.subject || '', gradeLevel: c.gradeLevel || '', grade: c.grade || '', description: c.description || '',
  price: priceValue(c), discountPercent: Number(c.discountPercent) || 0, coverUrl: c.coverUrl || '', status: c.status,
})

/** The first thing stopping a course from being saved, or ''. */
export const courseProblem = (c) => (c.title.trim() ? priceProblem(c) : 'اكتب اسم الكورس')

/** What the student pays after the discount. */
export const finalPrice = (c) => (Number(c.discountPercent) > 0
  ? Math.round(Number(c.price) * (100 - Number(c.discountPercent))) / 100
  : Number(c.price))
