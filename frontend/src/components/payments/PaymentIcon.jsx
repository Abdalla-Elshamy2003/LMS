// Badges for the ways to pay, drawn here in each brand's colours (not their logos), so they read at a glance.

export const METHOD_META = {
  VODAFONE_CASH: { label: 'فودافون كاش', account: 'رقم محفظة فودافون كاش', sender: 'رقم المحفظة اللي حوّلت منها', ref: 'رقم العملية من رسالة فودافون' },
  INSTAPAY: { label: 'إنستاباي', account: 'عنوان الدفع (IPA) أو الرقم', sender: 'اسمك أو رقمك على إنستاباي', ref: 'الرقم المرجعي للتحويل' },
  FAWRY: { label: 'فوري', account: 'كود الخدمة أو رقم الحساب', sender: 'رقم موبايلك', ref: 'الرقم المرجعي من إيصال فوري' },
}

/**
 * The payment providers' own identifying colours. These are other companies' brand colours, not droos inks,
 * so they are the one place a literal colour is correct; they must not leak into the rest of the UI.
 */
const PROVIDER = {
  vodafone: 'rgb(230 0 0)',
  instapay: 'rgb(96 32 128)',
  instapaySpark: 'rgb(252 211 77)',
  fawry: 'rgb(255 210 0)',
  fawryInk: 'rgb(0 76 151)',
  paper: 'rgb(255 255 255)',
}

const Badge = ({ label, size, className, children }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} className={className} role="img" aria-label={label}>{children}</svg>
)

export default function PaymentIcon({ code, size = 40, className = '' }) {
  if (code === 'VODAFONE_CASH') return (
    <Badge label={METHOD_META.VODAFONE_CASH.label} size={size} className={className}>
      <rect width="48" height="48" rx="12" fill={PROVIDER.vodafone} />
      <rect x="11" y="15" width="26" height="19" rx="4" fill="none" stroke={PROVIDER.paper} strokeWidth="2.6" />
      <path d="M29 22h8v6h-8a3 3 0 0 1 0-6z" fill={PROVIDER.paper} />
      <circle cx="30.5" cy="25" r="1.4" fill={PROVIDER.vodafone} />
      <path d="M14 15l14-5 2 5" fill="none" stroke={PROVIDER.paper} strokeWidth="2.6" strokeLinejoin="round" />
    </Badge>
  )
  if (code === 'INSTAPAY') return (
    <Badge label={METHOD_META.INSTAPAY.label} size={size} className={className}>
      <rect width="48" height="48" rx="12" fill={PROVIDER.instapay} />
      <path d="M14 19h17l-4-4M34 29H17l4 4" fill="none" stroke={PROVIDER.paper} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M25 22.5l-3 5h4l-3 5" fill="none" stroke={PROVIDER.instapaySpark} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Badge>
  )
  if (code === 'FAWRY') return (
    <Badge label={METHOD_META.FAWRY.label} size={size} className={className}>
      <rect width="48" height="48" rx="12" fill={PROVIDER.fawry} />
      <text x="24" y="30" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900" fontSize="15" fill={PROVIDER.fawryInk}>fawry</text>
    </Badge>
  )
  return <span style={{ width: size, height: size }} aria-hidden="true" className={`inline-block rounded-xl bg-ink-100 ${className}`} />
}
