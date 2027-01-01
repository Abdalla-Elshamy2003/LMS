import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

/** The inked band that closes a public page: one line, one supporting sentence, and a labelled way in for each visitor. */
export default function ClosingBand({ title, text, compact = false }) {
  return (
    <section className={`ink-field ${compact ? 'rounded-3xl px-6 py-10' : 'px-5 py-16 sm:py-20'}`}>
      <div className="mx-auto max-w-2xl text-center">
        <h2 className={`font-extrabold leading-tight ${compact ? 'text-2xl' : 'text-3xl sm:text-4xl'}`}>{title}</h2>
        {text && <p className="mt-3 text-brand-100">{text}</p>}
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/plans" className="btn btn-lg bg-white text-brand-800 hover:bg-brand-50">
            مدرس أو سنتر؟ شوف الأسعار <ArrowLeft size={18} aria-hidden="true" />
          </Link>
          <Link to="/register" className="btn btn-lg border-2 border-white text-white hover:bg-white hover:text-ink-900">طالب؟ اعمل حسابك</Link>
        </div>
      </div>
    </section>
  )
}
