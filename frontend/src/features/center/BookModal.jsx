import { useCallback, useState } from 'react'
import { BookMarked } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { SCHOOL_YEARS } from '../../lib/format'
import { Field, Modal } from '../../components/ui'
import { Notice, SubmitButton } from './centerUi'
import { cairoToday } from './centerUtils'

export default function BookModal({ book, teachers, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: book.title || '', teacherId: book.teacherId ? String(book.teacherId) : '', description: book.description || '',
    grade: book.grade || '', price: book.price ?? '', releaseDate: book.releaseDate || cairoToday(),
    stock: book.stock ?? '', active: book.id ? book.active : true,
  })
  const [priceError, setPriceError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const save = useAction(useCallback((body) => (book.id ? api.put(`/center/books/${book.id}`, body) : api.post('/center/books', body)), [book.id]))

  const submit = async (e) => {
    e.preventDefault()
    if (form.price === '') { setPriceError('اكتب السعر، أو 0 لو مجاني'); return }
    const res = await save.run({
      ...form, teacherId: form.teacherId ? Number(form.teacherId) : null, price: Number(form.price),
      stock: form.stock === '' ? null : Number(form.stock),
    })
    if (res) onSaved(book.id ? 'اتحفظ الكتاب' : `اتضاف «${form.title}» — الطلاب يقدروا يحجزوه دلوقتي`)
  }

  return (
    <Modal open onClose={onClose} title={book.id ? `تعديل ${book.title}` : 'كتاب أو ملزمة جديدة'} icon={BookMarked} wide
      footer={<SubmitButton form="center-book-form" pending={save.pending} className="w-full sm:w-auto">حفظ</SubmitButton>}>
      <form id="center-book-form" onSubmit={submit} className="space-y-4">
        <Field label="اسم الكتاب" required>{(p) => <input {...p} className="input" value={form.title} onChange={set('title')} placeholder="ملزمة الكهربية — الترم الأول" />}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="المدرس">
            {(p) => (
              <select {...p} className="input" value={form.teacherId} onChange={set('teacherId')}>
                <option value="">لكل طلاب السنتر</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name} · {t.subject}</option>)}
              </select>
            )}
          </Field>
          <Field label="السنة الدراسية">
            {(p) => (
              <select {...p} className="input" value={form.grade} onChange={set('grade')}>
                <option value="">—</option>
                {SCHOOL_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            )}
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="السعر (ج.م)" error={priceError}>{(p) => <input {...p} type="number" min="0" step="any" inputMode="decimal" className="input" value={form.price} onChange={(e) => { setPriceError(''); set('price')(e) }} />}</Field>
          <Field label="ميعاد النزول" required>{(p) => <input {...p} type="date" className="input" value={form.releaseDate} onChange={set('releaseDate')} />}</Field>
          <Field label="عدد النسخ" hint="سيبه فاضي لو النسخ مش محدودة" className="col-span-2 sm:col-span-1">{(p) => <input {...p} type="number" min="1" inputMode="numeric" className="input" value={form.stock} onChange={set('stock')} placeholder="من غير حد" />}</Field>
        </div>
        <Field label="وصف قصير">{(p) => <textarea {...p} rows={3} className="input" value={form.description} onChange={set('description')} placeholder="شرح + تمارين + امتحانات على الباب الأول" />}</Field>
        {book.id && (
          <label className="flex min-h-[44px] items-center gap-3 text-sm font-semibold text-ink-800">
            <input type="checkbox" className="h-5 w-5" checked={form.active} onChange={set('active')} /> متاح للحجز
          </label>
        )}
        {save.error && <Notice tone="danger">{save.error}</Notice>}
      </form>
    </Modal>
  )
}
