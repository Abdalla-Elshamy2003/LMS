import { SUBJECT_THEMES, themeFor } from '../../lib/subjectThemes'

/** Picks the look of the public page by subject, and offers that subject's suggested headline. */
export default function SubjectThemePicker({ form, setForm }) {
  const theme = themeFor(form.subjectTheme)
  return (
    <fieldset className="space-y-3">
      <legend className="label">شكل الصفحة حسب المادة</legend>
      <p className="field-hint !mt-0">
        بيغيّر الشريط اللي تحت الصورة («شرح يبسّط الصعب…») والرموز اللي بتتحرك في الخلفية، عشان تناسب مادتك.
      </p>
      <div className="flex flex-wrap gap-2">
        {Object.entries(SUBJECT_THEMES).map(([key, t]) => {
          const on = (form.subjectTheme || 'math') === key
          return (
            <button type="button" key={key} aria-pressed={on} onClick={() => setForm((f) => ({ ...f, subjectTheme: key }))}
              className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold transition ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 bg-white text-ink-700 hover:border-ink-400 hover:bg-ink-50'}`}>
              {t.label}
            </button>
          )
        })}
      </div>
      <div className="rounded-xl bg-ink-50 p-3 text-sm leading-relaxed text-ink-700">
        <span className="text-ink-500">هيظهر للزوار: </span>{theme.strip.map(([, text]) => text).join(' · ')}
        {form.headline !== theme.headline && (
          <button type="button" className="mt-1 block min-h-[44px] text-start font-semibold text-brand-700 hover:underline"
            onClick={() => setForm((f) => ({ ...f, headline: themeFor(f.subjectTheme).headline }))}>
            استخدم عنوان مقترح: «{theme.headline}»
          </button>
        )}
      </div>
    </fieldset>
  )
}
