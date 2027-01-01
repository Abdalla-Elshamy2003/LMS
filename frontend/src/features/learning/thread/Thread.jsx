import { Send } from 'lucide-react'
import { Spinner } from '../../../components/ui'
import { timeAgo } from '../../../lib/format'

/** One message in a conversation. The reader's own messages sit on the start side in brand ink. */
export function MessageBubble({ mine, author, at, children }) {
  return (
    <li className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
      <div className={`max-w-[86%] rounded-2xl px-4 py-3 ${mine ? 'bg-brand-600 text-white' : 'border border-ink-200 bg-white text-ink-800'}`}>
        <p className={`mb-1 text-xs ${mine ? 'text-brand-100' : 'text-ink-500'}`}>{author} · {timeAgo(at)}</p>
        <p className="whitespace-pre-wrap text-sm leading-7">{children}</p>
      </div>
    </li>
  )
}

/** Reply field + send. Enter sends, Shift+Enter makes a new line. */
export function ReplyBox({ value, onChange, onSend, pending, maxLength, showLabel = false }) {
  const submit = (e) => { e.preventDefault(); onSend() }
  const onKeyDown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend() } }
  return (
    <form onSubmit={submit} className="flex items-end gap-2">
      <textarea aria-label="اكتب ردك" value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} maxLength={maxLength}
        className="input min-h-[48px] flex-1 resize-none" rows={2} placeholder="اكتب ردك هنا..." />
      <button type="submit" disabled={pending || !value.trim()} aria-label="إرسال الرد" className="btn-primary h-12 px-4">
        {pending ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <Send size={17} aria-hidden="true" />}
        {showLabel && <span className="hidden sm:inline">إرسال</span>}
      </button>
    </form>
  )
}

/** A row of mutually exclusive filters. `options` is [{ value, label }]. */
export function FilterChips({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`btn border ${value === o.value ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-200 bg-white text-ink-700 hover:border-brand-300'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function FormError({ children }) {
  return children ? <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{children}</p> : null
}
