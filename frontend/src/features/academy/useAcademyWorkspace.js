import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { MAX_IMAGE_BYTES, WORKSPACE_KEY } from './academy.config'
import { contentBody, isDirty, paymentsBody, rebase } from './academyForm'

const runTask = async (fn) => { await fn(); return true }
const imageBody = (file) => { const body = new FormData(); body.append('file', file); return body }

/**
 * Everything the academy settings page reads and writes: the list of teacher spaces, the selected one and its
 * editable copy (`form`), its courses and student accounts, and one write-at-a-time runner with its message and error.
 */
export function useAcademyWorkspace({ allowed, admin }) {
  const academies = useResource(allowed ? '/academies' : null)
  const teachers = useResource(admin ? '/users/teachers' : null, { initial: [] })
  const [selected, setSelected] = useState('')
  const [form, setForm] = useState(null)
  const [message, setMessage] = useState('')
  const [invalid, setInvalid] = useState('')
  const task = useAction(runTask)
  const items = academies.data
  const url = selected ? `/academies/${selected}` : null
  const courses = useResource(url && `${url}/courses`, { initial: [] })
  const students = useResource(url && `${url}/students`, { initial: [] })

  useEffect(() => { if (items) setSelected((current) => current || String(items[0]?.id || '')) }, [items])
  const saved = items?.find((x) => String(x.id) === selected)
  // What the form was last in step with. When the saved record changes under it (a poster, a video, a new owner), only
  // the fields nobody edited follow; unsaved text stays in its box.
  const base = useRef(null)
  useEffect(() => {
    const before = base.current
    base.current = saved || null
    setForm((f) => (saved ? (f && f.id === saved.id ? rebase(f, before, saved) : { ...saved }) : null))
  }, [saved])

  /** Runs one write; a second call while it is in flight is ignored. Shows `success` only when it went through. */
  const run = useCallback(async (fn, success) => {
    setMessage(''); setInvalid('')
    if (await task.run(fn)) setMessage(success)
  }, [task.run])

  const patchItem = (id, patch) => academies.setData((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const putPage = async (body) => { const { data } = await api.put(url, body); patchItem(data.id, data) }
  // A text save: what was sent is no longer an edit, so the form takes the server's version of it.
  const saveText = (toBody) => run(async () => {
    const body = toBody(form, saved)
    const { data } = await api.put(url, body)
    base.current = body
    patchItem(data.id, data)
  }, 'تم حفظ محتوى الصفحة')
  const pickImage = (file, then) => {
    if (!file) return
    if (file.size > MAX_IMAGE_BYTES) { setMessage(''); setInvalid('اختر صورة أصغر من 3 ميجابايت'); return }
    then()
  }
  const reloadStudents = () => students.reload()

  return {
    items, selected, setSelected, form, setForm, loadError: academies.error, reload: academies.reload,
    teachers: teachers.data || [], courses: courses.data || [], students: students.data || [],
    listError: courses.error || students.error ? 'تعذّر تحميل الكورسات أو حسابات الطلاب' : '',
    busy: task.pending, message, error: invalid || task.error,

    dirty: isDirty(form, saved),
    savePage: () => saveText(contentBody),
    savePayments: () => saveText(paymentsBody),
    // Adding or removing a video saves at once, on top of the page as it is published, so text still being typed in
    // the content tab is not published with it. `after` runs only on success: a failed save keeps what was typed.
    saveVideos: (videos, success, after) => run(async () => {
      await putPage({ ...saved, videos })
      after?.()
    }, success),
    uploadImage: (slot, file) => pickImage(file, () => run(async () => {
      const { data } = await api.post(`${url}/images/${slot}`, imageBody(file))
      if (slot === 'photo') patchItem(saved.id, { photoUrl: data.url })
    }, 'تم رفع الصورة وحفظها')),
    // Promotional posters: added one at a time (stored in the database), reordered or removed with a page save.
    addPoster: (file) => pickImage(file, () => run(async () => {
      const { data } = await api.post(`${url}/gallery`, imageBody(file))
      patchItem(data.id, { gallery: data.gallery })
    }, 'تم رفع الصورة الدعائية')),
    saveGallery: (gallery, success) => run(() => putPage({ ...saved, gallery }), success),

    setOwner: (userId) => run(async () => {
      const { data } = await api.put(`${url}/owner`, { userId: userId ? Number(userId) : null })
      patchItem(data.id, data)
    }, 'تم ربط الصفحة بحساب المدرس'),
    setHome: () => run(async () => { await api.put(`${url}/home`); await academies.reload() }, 'تم تعيين الصفحة الرئيسية'),
    createAcademy: (body, after) => run(async () => {
      const { data } = await api.post('/academies', body)
      after?.()
      await academies.reload()
      setSelected(String(data.id))
    }, 'تم إنشاء مساحة مستقلة وحساب للمدرس'),
    saveCredentials: (credentials, after) => run(async () => {
      await api.put(`${url}/credentials`, credentials)
      after?.()
    }, 'تم تفعيل حساب المدرس وحفظ بيانات الدخول الجديدة'),

    saveStudent: (account, editingId, after) => run(async () => {
      if (editingId) await api.put(`${url}/students/${editingId}`, account)
      else await api.post(`${url}/students`, account)
      await reloadStudents()
      after?.()
    }, editingId ? 'تم تعديل إتاحة الكورسات للطالب' : 'تم إنشاء حساب الطالب وتحديد كورساته'),
    // Removing a student archives the account rather than erasing it: attendance, grades and submissions all
    // reference the student, so a real delete would take their whole record with them. The student disappears
    // from this list and can no longer log in, and the username is freed so the same one can be issued again.
    removeStudent: (student, after) => run(async () => {
      await api.delete(`${url}/students/${student.id}`)
      await reloadStudents()
      after?.()
    }, `تم حذف حساب ${student.fullName}`),

    enterWorkspace: () => {
      sessionStorage.setItem(WORKSPACE_KEY, JSON.stringify({ id: form.id, name: form.name, slug: form.slug }))
      window.location.href = '/app/courses'
    },
  }
}
