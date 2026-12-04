import MarketingPage from '../marketing/MarketingPage'

/** The checkout layout: what you are buying and where to pay on one side, the form on the other. A task screen, kept calm. */
export default function CheckoutShell({ title, summary, children }) {
  return (
    <MarketingPage>
      <div className="mx-auto max-w-5xl px-5 pb-20 pt-28 sm:pt-32">
        <h1 className="text-3xl font-extrabold text-ink-900 sm:text-4xl">{title}</h1>
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-5 lg:gap-8">
          <div className="space-y-5 lg:col-span-2">{summary}</div>
          <div className="lg:col-span-3">{children}</div>
        </div>
      </div>
    </MarketingPage>
  )
}

/** The white sheet a checkout form sits on. */
export function FormSheet({ as: Tag = 'div', className = '', children, ...rest }) {
  return <Tag className={`card space-y-4 p-5 sm:p-7 ${className}`} {...rest}>{children}</Tag>
}
