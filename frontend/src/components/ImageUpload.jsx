import { useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import api from '../lib/api'
import { useAction } from '../hooks/useResource'
import { Spinner } from './ui'

const MAX_BYTES = 3 * 1024 * 1024
const ACCEPT = 'image/png,image/jpeg'

const uploadImage = (file) => {
  const body = new FormData()
  body.append('file', file)
  return api.post('/images', body)
}

/**
 * Picks a PNG/JPG, uploads it, and hands the resulting public URL to `onChange`. The value stays a
 * plain URL string, so it drops into forms that used to take a typed link.
 */
export default function ImageUpload({ value, onChange, label = 'رفع صورة' }) {
  const input = useRef(null)
  const [invalid, setInvalid] = useState('')
  const upload = useAction(uploadImage, { onSuccess: (data) => onChange(data.url) })
  const error = invalid || upload.error

  const pick = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!ACCEPT.split(',').includes(file.type)) { setInvalid('الصورة لازم تكون PNG أو JPG'); return }
    if (file.size > MAX_BYTES) { setInvalid('اختر صورة أصغر من 3 ميجابايت'); return }
    setInvalid('')
    upload.run(file)
  }

  return (
    <div className="mt-2">
      <div className="flex items-center gap-3">
        {value
          ? <img src={value} alt="معاينة الصورة المرفوعة" width="96" height="64" className="h-16 w-24 rounded-xl border border-ink-200 object-cover" />
          : <div aria-hidden="true" className="grid h-16 w-24 place-items-center rounded-xl border-2 border-dashed border-ink-300 text-ink-400"><ImagePlus size={22} /></div>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-soft" disabled={upload.pending} aria-busy={upload.pending || undefined} onClick={() => input.current?.click()}>
            {upload.pending ? <Spinner className="h-4 w-4" /> : <ImagePlus size={16} aria-hidden="true" />}{value ? 'تغيير الصورة' : label}
          </button>
          {value && !upload.pending && (
            <button type="button" className="btn-ghost" onClick={() => onChange('')}><X size={16} aria-hidden="true" />إزالة</button>
          )}
        </div>
      </div>
      <input ref={input} type="file" accept={ACCEPT} className="hidden" tabIndex={-1} aria-hidden="true" onChange={pick} />
      {error && <p role="alert" className="field-error">{error}</p>}
    </div>
  )
}
