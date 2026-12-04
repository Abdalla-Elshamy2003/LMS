import { useEffect, useRef, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { useAction } from '../../hooks/useResource'
import { PendingButton } from '../_shared'
import { MAX_IMAGE } from './studio.model'

const FRAME = { tall: 'h-24 w-20', wide: 'h-20 w-36' }

/** The teacher's photo or cover: picked now and sent once the teacher exists, or uploaded straight away when editing. */
export default function TeacherImage({ label, current, file, onPick, shape = 'wide' }) {
  const input = useRef(null)
  const [error, setError] = useState('')
  const [local, setLocal] = useState('')
  const upload = useAction(onPick)
  useEffect(() => {
    if (!file) { setLocal(''); return undefined }
    const url = URL.createObjectURL(file); setLocal(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  const preview = local || current
  const pick = (e) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    if (!/^image\/(png|jpeg)$/.test(f.type)) { setError('الصورة لازم تكون PNG أو JPG'); return }
    if (f.size > MAX_IMAGE) { setError('اختر صورة أصغر من 3 ميجابايت'); return }
    setError(''); upload.run(f)
  }
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex items-center gap-3">
        <span className={`grid shrink-0 place-items-center overflow-hidden rounded-xl border border-ink-200 bg-ink-50 text-ink-400 ${FRAME[shape] || FRAME.wide}`}>
          {preview ? <img src={preview} alt="" className="h-full w-full object-cover object-top" /> : <ImagePlus size={22} aria-hidden="true" />}
        </span>
        <PendingButton type="button" pending={upload.pending} icon={ImagePlus} className="btn-soft"
          aria-label={`${preview ? 'تغيير' : 'اختيار'} ${label}`} onClick={() => input.current?.click()}>
          {preview ? 'تغيير' : 'اختيار صورة'}
        </PendingButton>
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg" className="hidden" tabIndex={-1} aria-hidden="true" onChange={pick} />
      {error && <p role="alert" className="field-error">{error}</p>}
    </div>
  )
}
