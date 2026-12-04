import { useId } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { useDialog } from '../../hooks/useDialog'
import { EASE_OUT } from './motion'

const WIDTH = { md: 'max-w-lg', wide: 'max-w-2xl', lg: 'max-w-4xl', xl: 'max-w-6xl' }

export function Modal({ open, onClose, title, children, wide = false, size }) {
  const dialogRef = useDialog(open, onClose)
  const titleId = useId()
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink-950/50" onClick={onClose} aria-hidden="true" />
          <motion.div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
            className={`relative w-full ${WIDTH[size] || (wide ? WIDTH.wide : WIDTH.md)} max-h-[92vh] overflow-y-auto rounded-t-3xl border border-ink-200 bg-white p-5 shadow-lift outline-none sm:rounded-3xl sm:p-6`}
            initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id={titleId} className="font-display text-xl font-extrabold text-ink-900">{title}</h2>
              <button type="button" onClick={onClose} aria-label="إغلاق" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-500 transition hover:bg-ink-100 hover:text-ink-900"><X size={20} aria-hidden="true" /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
