import { useId, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus } from 'lucide-react'
import { EASE_OUT } from '../ui'

/**
 * Questions and answers as a ruled list, one open at a time.
 * `items` is `[{ q, a }]`; `defaultOpen` is the index open at first (-1 for none).
 */
export default function FAQAccordion({ items = [], defaultOpen = 0, className = 'mx-auto max-w-3xl' }) {
  const [open, setOpen] = useState(defaultOpen)
  const baseId = useId()
  return (
    <div className={`w-full border-t-2 border-ink-900 ${className}`}>
      {items.map((item, i) => {
        const isOpen = open === i
        const buttonId = `${baseId}-q-${i}`
        const panelId = `${baseId}-a-${i}`
        return (
          <div key={item.q} className="border-b border-ink-200">
            <h3>
              <button type="button" id={buttonId} aria-expanded={isOpen} aria-controls={panelId} onClick={() => setOpen(isOpen ? -1 : i)}
                className="group flex min-h-[64px] w-full items-center justify-between gap-5 py-4 text-start">
                <span className={`font-display text-xl font-bold leading-snug transition-colors duration-200 group-hover:text-brand-700 ${isOpen ? 'text-brand-700' : 'text-ink-900'}`}>{item.q}</span>
                <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 transition duration-200 ease-out ${isOpen ? 'rotate-45 border-brand-600 bg-brand-600 text-white' : 'border-ink-300 text-ink-900 group-hover:border-brand-600'}`}>
                  <Plus size={18} strokeWidth={2.6} />
                </span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div id={panelId} role="region" aria-labelledby={buttonId} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: EASE_OUT }} className="overflow-hidden">
                  <p className="max-w-[65ch] pb-6 text-base leading-8 text-ink-600">{item.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}
