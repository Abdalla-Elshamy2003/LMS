import MarketingNav from '../../components/marketing/MarketingNav'
import MarketingFooter from '../../components/marketing/MarketingFooter'

/** The frame every public page shares: the board ground, the site nav and the footer. */
export default function MarketingPage({ children, className = '' }) {
  return (
    <div className={`board min-h-screen overflow-x-clip text-ink-900 ${className}`}>
      <MarketingNav solid />
      <main id="main">{children}</main>
      <MarketingFooter />
    </div>
  )
}
