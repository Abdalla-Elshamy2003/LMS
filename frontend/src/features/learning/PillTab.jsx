/** A filter or view switch drawn as a pill; `active` is announced through aria-pressed. */
export default function PillTab({ active, onClick, icon: Icon, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={!!active}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition duration-150 ${active ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 bg-white text-ink-700 hover:border-brand-300 hover:bg-brand-50'}`}>
      {Icon && <Icon size={15} aria-hidden="true" />}{children}
    </button>
  )
}
