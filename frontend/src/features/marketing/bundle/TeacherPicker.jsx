import { Avatar } from '../../../components/ui'

/** The closing prompt of the package page: pick a teacher and jump back to their section. */
export default function TeacherPicker({ members, onPick }) {
  return (
    <section className="ink-field-navy px-5 py-16 text-center sm:py-20">
      <h2 className="text-3xl font-extrabold sm:text-4xl">مين هيكون مدرسك؟</h2>
      <p className="mx-auto mt-3 max-w-xl text-brand-100">دوس على أي مدرس وارجع لقسمه، أو ادخل مساحته على طول.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        {members.map((m, i) => (
          <button key={m.id ?? i} type="button" onClick={() => onPick(i)}
            className="flex min-h-[48px] items-center gap-2 rounded-full bg-white/10 py-1.5 pe-5 ps-1.5 text-sm font-semibold transition hover:bg-white hover:text-ink-900">
            <Avatar name={m.name || m.subject} src={m.photoUrl} size={36} color="bg-brand-600" className="object-top" />
            {m.subject}
          </button>
        ))}
      </div>
    </section>
  )
}
