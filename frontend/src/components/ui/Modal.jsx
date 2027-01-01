import { useId } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { useDialog } from '../../hooks/useDialog'
import LeafMark from '../brand/LeafMark'
import { EASE_OUT } from './motion'

const WIDTH = { md: 'sm:max-w-xl', wide: 'sm:max-w-3xl', lg: 'sm:max-w-5xl', xl: 'sm:max-w-6xl' }

const TONES = {
  brand: { band: 'bg-brand-50', chip: 'bg-brand-600 text-white', mark: 'brand' },
  mint: { band: 'bg-mint-50', chip: 'bg-mint-600 text-white', mark: 'mint' },
  grape: { band: 'bg-grape-50', chip: 'bg-grape-600 text-white', mark: 'grape' },
  sun: { band: 'bg-sun-50', chip: 'bg-sun-400 text-ink-950', mark: 'sun' },
  danger: { band: 'bg-rose-50', chip: 'bg-rose-600 text-white', mark: '#e11d48' },
}

/**
 * The one dialog. Rendered into <body> so no page transform, overflow or stacking context can clip it.
 *
 * Anatomy: a tinted header band (icon chip, title, optional description, the droos mark), a scrolling body,
 * and an optional sticky `footer` for the actions, so Save/Cancel stay visible on long forms. On phones it is
 * a bottom sheet. Buttons in `footer` that submit a form in the body use `form="<form id>"`.
 *
 *   <Modal open onClose title="إضافة طالب" icon={UserPlus} footer={<><button form="f" className="btn-primary">حفظ</button>…</>}>
 *
 * `container` draws it inside another element: a full-screen player hides everything outside itself.
 * `dismissable={false}` hides the close button and ignores Escape/backdrop (for steps the user must answer).
 */
export function Modal({
  open, onClose, title, description, icon: Icon, tone = 'brand', children, footer,
  wide = false, size, dismissable = true, bodyClassName = '', container,
}) {
  const close = dismissable ? onClose : undefined
  const dialogRef = useDialog(open, close)
  const titleId = useId()
  const descId = useId()
  const t = TONES[tone] || TONES.brand

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <div className="absolute inset-0 bg-ink-950/55" onClick={close} aria-hidden="true" />
          <motion.div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId}
            aria-describedby={description ? descId : undefined} tabIndex={-1}
            className={`relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[1.75rem] border border-ink-200 bg-white
              shadow-float outline-none sm:max-h-[88dvh] sm:rounded-[1.75rem] ${WIDTH[size] || (wide ? WIDTH.wide : WIDTH.md)}`}
            initial={{ opacity: 0, y: 28, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.98 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}>
            <div className={`relative shrink-0 overflow-hidden border-b border-ink-200 px-5 pb-5 pt-3 sm:px-7 sm:pt-6 ${t.band}`}>
              <span aria-hidden="true" className="mx-auto mb-3 block h-1.5 w-12 rounded-full bg-ink-300 sm:hidden" />
              <LeafMark ink={t.mark} size={120} className="absolute -bottom-10 end-14 opacity-[0.12]" />
              <div className="relative flex items-start gap-4">
                {Icon && <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${t.chip}`}><Icon size={22} aria-hidden="true" /></span>}
                <div className="min-w-0 flex-1 pt-0.5">
                  <h2 id={titleId} className="font-display text-xl font-extrabold leading-snug text-ink-900 sm:text-[1.375rem]">{title}</h2>
                  {description && <p id={descId} className="mt-1 text-sm leading-relaxed text-ink-600">{description}</p>}
                </div>
                {dismissable && (
                  <button type="button" onClick={onClose} aria-label="إغلاق"
                    className="-me-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-600 transition hover:bg-white hover:text-ink-900">
                    <X size={20} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6 ${bodyClassName}`}>{children}</div>

            {footer && (
              <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-t border-ink-200 bg-ink-50 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    container || document.body,
  )
}
