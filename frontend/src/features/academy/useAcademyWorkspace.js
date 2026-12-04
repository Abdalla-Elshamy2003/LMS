import { useCallback, useEffect, useState } from 'react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { MAX_IMAGE_BYTES, WORKSPACE_KEY } from './academy.config'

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
  const base = selected ? `/academies/${selected}` : null
  const courses = useResource(base && `${base}/courses`, { initial: [] })
  const students = useResource(base && `${base}/students`, { initial: [] })

  useEffect(() => { if (items) setSelected((current) => current || String(items[0]?.id || '')) }, [items])
  useEffect(() => {
    const academy = items?.find((x) => String(x.id) === selected)
    setForm(academy ? { ...academy } : null)
  }, [selected, items])

  /** Runs one write; a second call while it is in flight is ignored. Shows `success` only when it went through. */
  const run = useCallback(async (fn, success) => {
    setMessage(''); setInvalid('')
    if (await task.run(fn)) setMessage(success)
  }, [task.run])

  const replaceItem = (data) => academies.setData((list) => list.map((x) => (x.id === data.id ? data : x)))
  const putPage = async (body) => { const { data } = await api.put(base, body); replaceItem(data); return data }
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

    savePage: () => run(() => putPage(form), 'تم حفظ محتوى الصفحة'),
    // Videos ride along with the rest of the page content, so adding or removing one saves immediately
    // rather than waiting for the content form's own save button. `after` runs only on success, so a failed
    // save never wipes what was typed.
    saveVideos: (videos, success, after) => run(async () => {
      const data = await putPage({ ...form, videos })
      setForm((f) => ({ ...f, videos: data.videos || videos }))
      after?.()
    }, success),
    uploadImage: (slot, file) => pickImage(file, () => run(async () => {
      const { data } = await api.post(`${base}/images/${slot}`, imageBody(file))
      if (slot === 'photo') setForm((f) => ({ ...f, photoUrl: data.url }))
    }, 'تم رفع الصورة وحفظها')),
    // Promotional posters: added one at a time (stored in the database), reordered or removed with a page save.
    addPoster: (file) => pickImage(file, () => run(async () => {
      const { data } = await api.post(`${base}/gallery`, imageBody(file))
      academies.setData((list) => list.map((x) => (x.id === data.id ? { ...x, gallery: data.gallery } : x)))
      setForm((f) => ({ ...f, gallery: data.gallery }))
    }, 'تم رفع الصورة الدعائية')),
    saveGallery: (gallery, success) => run(async () => {
      const data = await putPage({ ...form, gallery })
      setForm((f) => ({ ...f, gallery: data.gallery || gallery }))
    }, success),

    setOwner: (userId) => run(async () => {
      const { data } = await api.put(`${base}/owner`, { userId: userId ? Number(userId) : null })
      replaceItem(data)
    }, 'تم ربط الصفحة بحساب المدرس'),
    setHome: () => run(async () => { await api.put(`${base}/home`); await academies.reload() }, 'تم تعيين الصفحة الرئيسية'),
    createAcademy: (body, after) => run(async () => {
      const { data } = await api.post('/academies', body)
      after?.()
      await academies.reload()
      setSelected(String(data.id))
    }, 'تم إنشاء مساحة مستقلة وحساب للمدرس'),
    saveCredentials: (credentials, after) => run(async () => {
      await api.put(`${base}/credentials`, credentials)
      after?.()
    }, 'تم تفعيل حساب المدرس وحفظ بيانات الدخول الجديدة'),

    saveStudent: (account, editingId, after) => run(async () => {
      if (editingId) await api.put(`${base}/students/${editingId}`, account)
      else await api.post(`${base}/students`, account)
      await reloadStudents()
      after?.()
    }, editingId ? 'تم تعديل إتاحة الكورسات للطالب' : 'تم إنشاء حساب الطالب وتحديد كورساته'),
    // Removing a student archives the account rather than erasing it: attendance, grades and submissions all
    // reference the student, so a real delete would take their whole record with them. The student disappears
    // from this list and can no longer log in, and the username is freed so the same one can be issued again.
    removeStudent: (student, after) => run(async () => {
      await api.delete(`${base}/students/${student.id}`)
      await reloadStudents()
      after?.()
    }, `تم حذف حساب ${student.fullName}`),

    enterWorkspace: () => {
      sessionStorage.setItem(WORKSPACE_KEY, JSON.stringify({ id: form.id, name: form.name, slug: form.slug }))
      window.location.href = '/app/courses'
    },
  }
}
