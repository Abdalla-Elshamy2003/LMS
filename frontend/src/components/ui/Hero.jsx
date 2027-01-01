import LeafMark from '../brand/LeafMark'

// The art is painted on the same royal blue as the field; fading its inner edge removes any seam.
const ART_FADE_SIDE = 'linear-gradient(to right, #000 52%, transparent 100%)'
const ART_FADE_DOWN = 'linear-gradient(to bottom, #000 55%, transparent 100%)'

/**
 * The header every app page opens with: a full-colour field, the page's h1, one line of description, and
 * an illustration in a fixed frame at the end side. The `welcome` variant is the taller greeting on the dashboard
 * and adds a row for quick facts. On phones only `welcome` keeps the picture, as a strip on top: on every other
 * page it would push the page's own content below the fold.
 *
 * Presentational only: the app shell's PageHero picks the art and the defaults for the current page.
 */
export function Hero({ title, description, art, actions, children, variant = 'page', className = '' }) {
  const welcome = variant === 'welcome'
  return (
    <header className={`ink-field relative isolate mb-6 overflow-hidden rounded-3xl ${className}`}>
      {art && welcome && (
        <img src={art} alt="" width="1200" height="670" decoding="async" fetchpriority="high"
          className="h-24 w-full object-cover object-[0%_35%] sm:hidden" style={{ maskImage: ART_FADE_DOWN, WebkitMaskImage: ART_FADE_DOWN }} />
      )}
      {art && (
        <img src={art} alt="" width="1200" height="670" decoding="async" fetchpriority="high"
          className="pointer-events-none absolute inset-y-0 end-0 hidden h-full w-[44%] max-w-[30rem] object-cover object-left sm:block"
          style={{ maskImage: ART_FADE_SIDE, WebkitMaskImage: ART_FADE_SIDE }} />
      )}
      <LeafMark ink="white" size={168} className="absolute -top-10 -start-10 -z-10 hidden opacity-[0.07] sm:block" />

      <div className={`relative flex flex-col justify-center gap-3 px-5 sm:gap-4 sm:max-w-[58%] sm:px-8 sm:py-8 lg:px-10
        ${welcome ? 'pb-5 pt-3 sm:min-h-[20rem]' : 'py-5 sm:min-h-[15rem]'}`}>
        <div>
          <h1 className={`font-display font-extrabold leading-tight ${welcome ? 'text-2xl sm:text-[2.5rem]' : 'text-2xl sm:text-[2rem]'}`}>{title}</h1>
          {description && <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-brand-100 sm:text-base">{description}</p>}
        </div>
        {children && <div className="flex flex-wrap gap-2 sm:gap-3">{children}</div>}
        {actions && <div className="hero-actions flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </header>
  )
}

/** One quick fact on the welcome header: a label and a value, set on the ink field. */
export function HeroFact({ label, value, icon: Icon }) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl bg-white/10 px-3 py-2 ring-1 sm:min-w-[8.5rem] sm:gap-3 sm:px-4 sm:py-3 ring-white/15">
      {Icon && <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/15 sm:grid"><Icon size={18} aria-hidden="true" /></span>}
      <div className="min-w-0">
        <p className="truncate text-xs text-brand-100">{label}</p>
        <p className="truncate font-display text-lg font-extrabold leading-tight">{value}</p>
      </div>
    </div>
  )
}
