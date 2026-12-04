import { usePageMeta } from '../lib/seo'
import MarketingPage from '../features/marketing/MarketingPage'
import LegalDocument from '../features/marketing/legal/LegalDocument'
import { LEGAL_DOCS } from '../features/marketing/legal/legalDocs'

export { LEGAL_LINKS } from '../features/marketing/legal/legalDocs'

/** Privacy, terms and refund policies. The text lives in features/marketing/legal/legalDocs.js. */
export default function Legal({ kind }) {
  const doc = LEGAL_DOCS[kind]
  usePageMeta({ title: doc.title, description: doc.intro, path: `/${kind}` })
  return (
    <MarketingPage>
      <LegalDocument kind={kind} doc={doc} />
    </MarketingPage>
  )
}
