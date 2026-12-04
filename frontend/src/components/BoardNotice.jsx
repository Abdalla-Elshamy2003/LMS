import BrandLogo from './Brand'

/**
 * A whole-screen message on the board: a missing page, a crashed screen. `art` is an optional illustration (see lib/illustrations.js).
 * Works outside the router, so the caller passes its own links or buttons as children.
 */
export default function BoardNotice({ art, title, text, children }) {
  return (
    <main dir="rtl" className="board grid min-h-screen place-items-center p-6 text-center">
      <div className="w-full max-w-md">
        <BrandLogo className="justify-center" />
        {art && <img src={art} alt="" width="800" height="600" decoding="async" className="mx-auto mt-6 h-auto w-full max-w-xs mix-blend-multiply" />}
        <h1 className={`${art ? 'mt-2' : 'mt-8'} font-display text-2xl font-extrabold text-ink-900 sm:text-3xl`}>{title}</h1>
        {text && <p className="mt-3 text-sm leading-7 text-ink-600">{text}</p>}
        {children && <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>}
      </div>
    </main>
  )
}
