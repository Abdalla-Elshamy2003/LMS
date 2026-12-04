/** Shared Framer Motion presets, so every screen enters the same way. */
export const EASE_OUT = [0.16, 1, 0.3, 1]

export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } }

export const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE_OUT } },
}

/** Scroll-reveal props for public pages: spread onto a motion element. */
export const reveal = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5, ease: EASE_OUT },
}
