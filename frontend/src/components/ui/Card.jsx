import LeafMark from '../brand/LeafMark'

const MARK_INK = { brand: 'brand', mint: 'mint', grape: 'grape', sun: 'sun', success: 'mint', danger: 'grape', ink: 'ink' }

/**
 * The one card surface: flat white, a 1px border, rounded. `mark` adds the droos D in the bottom corner,
 * tinted with `ink`, so cards carry the logo without competing with their content.
 * `interactive` gives links and buttons a border/tint hover instead of a lift.
 */
export function Card({ as: Tag = 'div', ink = 'brand', mark = false, interactive = false, padding = 'p-5 sm:p-6', className = '', children, ...rest }) {
  return (
    <Tag className={`${interactive ? 'card-interactive' : 'card'} relative overflow-hidden ${padding} ${className}`} {...rest}>
      {mark && <LeafMark ink={MARK_INK[ink] || 'brand'} size={96} className="absolute -bottom-6 -end-6 opacity-[0.1]" />}
      {children}
    </Tag>
  )
}
