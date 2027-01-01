import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import api from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import { fmtNum } from '../../lib/format'
import { useFlash, useFlashAction } from '../control/useFlash'
import { IMAGE_SLOTS, asCourse, blankCourse, blankTeacher, courseProblem, coursePayload, teacherForm } from './studio.model'

const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })
const imageBody = (file) => { const body = new FormData(); body.append('file', file); return body }

/** Sends the pictures picked while creating; answers with the names of the ones that did not go through. */
async function uploadPicked(academyId, files) {
  const failed = []
  for (const slot of Object.keys(IMAGE_SLOTS)) {
    if (!files[slot]) continue
    try { await api.post(`/academies/${academyId}/images/${slot}`, imageBody(files[slot])) } catch { failed.push(IMAGE_SLOTS[slot]) }
  }
  return failed
}

/**
 * State and writes for one teacher's page. `academyId === 'new'` builds a teacher and their courses in one request;
 * otherwise the teacher's own fields save together and every course saves on its own.
 */
export function useTeacherStudio(academyId) {
  const creating = academyId === 'new'
  const navigate = useNavigate()
  const location = useLocation()
  const teacher = useResource(creating ? null : `/admin/teachers/${academyId}`)
  const detail = teacher.data
  const [form, setForm] = useState(blankTeacher)
  const [courses, setCourses] = useState(() => (creating ? [blankCourse()] : []))
  const [files, setFiles] = useState({ photo: null, cover: null })
  const { flash, say, fail } = useFlash(location.state?.flash, { onChange: toTop })

  // The form fills once, when the teacher arrives; later saves refresh only what they changed.
  const filled = useRef(false)
  useEffect(() => {
    if (!detail || filled.current) return
    filled.current = true
    setForm(teacherForm(detail)); setCourses(detail.courses.map(asCourse))
  }, [detail])

  const setField = useCallback((k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value })), [])

  const create = async () => {
    const { data } = await api.post('/admin/teachers', { ...form, courses: courses.map(coursePayload) })
    const failed = await uploadPicked(data.academyId, files)
    const msg = `اتضاف ${data.name} و${fmtNum(data.courses.length)} كورس`
      + (failed.length ? ` — لكن ${failed.join(' و')} ما اترفعتش، ارفعها تاني من هنا` : '')
    navigate(`/app/control/teachers/${data.academyId}`, { replace: true, state: { flash: msg } })
  }
  const update = async () => {
    const { published, slug, ...rest } = form
    const { data } = await api.put(`/admin/teachers/${detail.academyId}`, rest)
    // Course cards keep whatever is still being typed in them; only the teacher's own fields refresh.
    teacher.setData(data)
    setForm((f) => ({ ...f, name: data.name, subject: data.subject, tagline: data.tagline, headline: data.headline, description: data.description,
      aboutText: data.aboutText, phone: data.phone, username: data.username, password: '', email: data.email }))
    say('اتحفظت بيانات المدرس')
  }
  const save = useFlashAction(creating ? create : update, { fail, fallback: creating ? 'تعذّر إضافة المدرس' : 'تعذّر حفظ بيانات المدرس' })
  const submit = (e) => {
    e.preventDefault()
    if (!form.name.trim() || !form.subject.trim()) return fail(null, 'اكتب اسم المدرس والمادة')
    if (creating && courses.some((c) => !c.title.trim())) return fail(null, 'اكتب اسم كل كورس أو شيل الكورس الفاضي')
    const unpriced = creating && courses.find(courseProblem)
    if (unpriced) return fail(null, `${unpriced.title}: ${courseProblem(unpriced)}`)
    return save.run()
  }

  const publish = useFlashAction(() => api.put(`/admin/teachers/${detail.academyId}/published`, { published: !detail.published }), {
    fail, fallback: 'تعذّر تغيير ظهور المدرس',
    onSuccess: () => {
      teacher.setData((d) => ({ ...d, published: !d.published }))
      say(detail.published ? `${detail.name} اتخفى من الموقع` : `${detail.name} بقى ظاهر في الموقع`)
    },
  })
  const togglePublished = () => (creating ? setForm((f) => ({ ...f, published: !f.published })) : publish.run())

  const upload = async (slot, file) => {
    try {
      await api.post(`/academies/${detail.academyId}/images/${slot}`, imageBody(file))
      const { data } = await api.get(`/admin/teachers/${detail.academyId}`)
      teacher.setData((d) => ({ ...d, photoUrl: data.photoUrl, coverUrl: data.coverUrl }))
      say(slot === 'photo' ? 'اتغيرت صورة المدرس' : 'اتغيرت صورة الغلاف')
    } catch (e) { fail(e, 'تعذّر رفع الصورة') }
  }
  const pickImage = (slot, file) => (creating ? setFiles((f) => ({ ...f, [slot]: file })) : upload(slot, file))

  return {
    creating, teacher, detail, form, setField, courses, setCourses, files, flash, say, fail,
    submit, saving: save.pending, togglePublished, publishing: publish.pending, pickImage,
    published: creating ? form.published : detail?.published,
    savedCourses: courses.filter((c) => c.id).length,
    addCourse: () => setCourses((list) => [...list, blankCourse()]),
    afterDelete: (msg) => navigate('/app/control?tab=teachers', { state: { flash: msg } }),
  }
}
