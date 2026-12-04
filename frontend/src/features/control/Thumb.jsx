const SHAPE = { square: 'h-10 w-10', wide: 'h-10 w-16' }

/** A small picture beside a row's name (teacher photo, course cover); an empty slot when there is none. */
export default function Thumb({ src, shape = 'square', top = false }) {
  return (
    <span aria-hidden="true" className={`block shrink-0 overflow-hidden rounded-lg bg-ink-100 ${SHAPE[shape] || SHAPE.square}`}>
      {src && <img src={src} alt="" loading="lazy" decoding="async" className={`h-full w-full object-cover ${top ? 'object-top' : ''}`} />}
    </span>
  )
}
