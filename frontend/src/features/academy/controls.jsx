import { ImagePlus } from 'lucide-react'
import { IMAGE_ACCEPT } from './academy.config'

/** A checkbox with its label and an optional line of explanation. */
export function CheckField({ label, hint, checked, onChange, disabled }) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-1 text-sm text-ink-800">
      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={Boolean(checked)} disabled={disabled}
        onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="font-semibold">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-relaxed text-ink-500">{hint}</span>}
      </span>
    </label>
  )
}

/** A button that opens the file picker for one PNG/JPG and hands the file to `onPick`. */
export function UploadButton({ label, disabled, onPick }) {
  return (
    <label className={`btn-soft w-full cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-brand-500 ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
      <ImagePlus size={18} aria-hidden="true" />{label}
      <input type="file" accept={IMAGE_ACCEPT} className="sr-only" disabled={disabled}
        onChange={(e) => { onPick(e.target.files[0]); e.target.value = '' }} />
    </label>
  )
}

/** Binds one key of a form object to a text control. */
export const bindField = (form, setForm, key) => ({
  value: form[key] || '',
  onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })),
})
