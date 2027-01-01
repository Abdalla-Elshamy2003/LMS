import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import MarketingNav from '../components/marketing/MarketingNav'
import MarketingFooter from '../components/marketing/MarketingFooter'
import { useResource } from '../hooks/useResource'
import { usePageMeta } from '../lib/seo'
import Hero from '../features/home/Hero'
import CapabilityStrip from '../features/home/CapabilityStrip'
import TeachersSection from '../features/home/TeachersSection'
import PackagesSection from '../features/home/PackagesSection'
import FeaturesSection from '../features/home/FeaturesSection'
import PricingSection from '../features/platform-subscriptions/components/PricingSection'
import AiBand from '../features/home/AiBand'
import HowItWorks from '../features/home/HowItWorks'
import ProtectionSection from '../features/home/ProtectionSection'
import FaqSection from '../features/home/FaqSection'
import ClosingCall from '../features/home/ClosingCall'
import { FAQ_JSON_LD } from '../features/home/content'

const NO_TEACHERS = []
const NO_BUNDLES = []

/** Links like /#packages from other pages: the router does not scroll to a hash, and the target only has its full height once the data is in. */
function useHashScroll(ready) {
  const { hash } = useLocation()
  useEffect(() => {
    if (!hash || !ready) return undefined
    const timer = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    return () => clearTimeout(timer)
  }, [hash, ready])
}

export default function Home() {
  usePageMeta({ path: '/', jsonLd: FAQ_JSON_LD })
  const { data, loading, error, reload } = useResource('/public/home')
  useHashScroll(!loading)

  return (
    <div dir="rtl" className="min-h-screen bg-white text-ink-900">
      <MarketingNav />
      <main>
        <Hero stats={data?.stats} />
        <CapabilityStrip />
        <TeachersSection teachers={data?.teachers || NO_TEACHERS} loading={loading} error={error} onRetry={reload} />
        <PackagesSection bundles={data?.bundles || NO_BUNDLES} loading={loading} error={error} onRetry={reload} />
        {/* Platform plans: what a teacher or center pays Droos, distinct from the teacher packages above. */}
        <PricingSection />
        <FeaturesSection />
        <AiBand />
        <HowItWorks />
        <ProtectionSection />
        <FaqSection />
        <ClosingCall />
      </main>
      <MarketingFooter />
    </div>
  )
}
