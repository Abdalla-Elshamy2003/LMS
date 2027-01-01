import { ChevronLeft, ListChecks } from 'lucide-react'
import { Card } from '../../components/ui'
import { bundleTodo } from './bundleRules'

/** The steps left before students can buy this package; each opens the place where it is done. Gone once it is ready. */
export default function BundleTodo({ bundle, onGo }) {
  const todo = bundleTodo(bundle)
  if (!todo.length) return null
  return (
    <Card as="section" aria-label="ناقص عشان الباقة تتباع" padding="p-4 sm:p-5" className="border-sun-300 bg-sun-50">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink-900"><ListChecks size={18} aria-hidden="true" />ناقص عشان الباقة تتباع</h2>
      <ul className="mt-2 divide-y divide-sun-200">
        {todo.map((t) => (
          <li key={t.key}>
            <button type="button" onClick={() => onGo(t.section, t.field)} className="group flex min-h-[48px] w-full items-center justify-between gap-3 py-2 text-start">
              <span className="text-sm"><b className="font-semibold text-ink-900 group-hover:underline">{t.text}</b><span className="block text-ink-700">{t.why}</span></span>
              <ChevronLeft size={18} aria-hidden="true" className="shrink-0 text-ink-600" />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
