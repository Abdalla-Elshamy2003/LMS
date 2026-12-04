import { motion } from 'framer-motion'
import { BundleCard, EmptyBundleCard } from '../../components/bundles/BundleCard'
import { Skeleton, reveal } from '../../components/ui'
import SectionHead from './SectionHead'

/** Teacher packages: the live bundles with one free slot beside them, or one full-width free slot when there are none yet. */
export default function PackagesSection({ bundles, loading }) {
  const none = !loading && bundles.length === 0
  return (
    <section id="packages" className="mx-auto max-w-[82rem] scroll-mt-24 px-5 pt-24 sm:px-8 sm:pt-32 xl:px-10">
      <SectionHead title="مدرسين اشتركوا مع بعض.. في باقة واحدة">
        افتح الباقة، اتعرّف على كل مدرس وشوف فيديوهاته، واختار اللي هتكمّل معاه، وكل مدرس ليه مساحته وكورساته.
      </SectionHead>
      <div className="mt-12 grid grid-flow-row-dense gap-6 lg:grid-cols-3">
        {loading
          ? <div role="status" aria-label="جارٍ تحميل الباقات" className="lg:col-span-2 lg:row-span-2"><Skeleton className="h-full min-h-[30rem] w-full" /></div>
          : bundles.map((bundle, i) => (
            <motion.div key={bundle.slug} {...reveal} transition={{ ...reveal.transition, delay: i * 0.1 }} className="lg:col-span-2 lg:row-span-2">
              <BundleCard bundle={bundle} className="h-full" />
            </motion.div>
          ))}
        {none
          ? <EmptyBundleCard className="lg:col-span-3" />
          : <EmptyBundleCard className="h-full lg:row-span-2" />}
      </div>
    </section>
  )
}
