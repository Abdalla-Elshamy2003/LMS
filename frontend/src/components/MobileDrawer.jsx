import { motion, AnimatePresence } from 'framer-motion'
import { useDialog } from '../hooks/useDialog'

/** The menu on phones: a dialog that keeps focus inside and closes with Escape or a tap outside. `trap={false}` while the tour points into it. */
export default function MobileDrawer({ open, onClose, trap = true, className = '', children }) {
  const ref = useDialog(open && trap, onClose)
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-ink-950/50 lg:hidden" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div ref={ref} role="dialog" aria-modal="true" aria-label="القائمة" tabIndex={-1}
            className={`fixed inset-y-0 start-0 z-50 w-72 max-w-[85vw] outline-none lg:hidden ${className}`}
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 360, damping: 36 }}>
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
