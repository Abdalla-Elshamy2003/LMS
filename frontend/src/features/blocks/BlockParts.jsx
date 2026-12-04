import { Ban, LockKeyhole, LockKeyholeOpen } from 'lucide-react'
import { Tag } from '../../components/ui'
import { Ltr } from '../_shared'

const ROW_BTN = 'whitespace-nowrap px-3.5 text-xs'

/** Blocked or working, always in words. */
export function BlockStatus({ blocked, label }) {
  return blocked ? <Tag tone="danger" icon={LockKeyhole}>{label || 'محظور'}</Tag> : <Tag tone="success">شغال</Tag>
}

/** Name with the login and phone under it; extra lines (reasons, seats) go in as children. */
export function PersonCell({ name, login, phone, children }) {
  return (
    <div className="min-w-[200px] max-w-md whitespace-normal">
      <p className="font-semibold text-ink-900">{name}</p>
      <p className="text-xs text-ink-600"><Ltr>{login || '—'}</Ltr>{phone && <> · <Ltr>{phone}</Ltr></>}</p>
      {children}
    </div>
  )
}

export function LiftButton({ onClick, pending, name }) {
  return (
    <button type="button" disabled={pending} onClick={onClick} aria-label={`فك الحظر عن ${name}`} className={`btn-soft ${ROW_BTN}`}>
      <LockKeyholeOpen size={15} aria-hidden="true" />فك الحظر
    </button>
  )
}

/** The one action a row offers: lift the block if there is one, otherwise open the block dialog. */
export function BlockToggle({ blocked, name, pending, onLift, onBlock, blockLabel = 'حظر' }) {
  if (blocked) return <LiftButton onClick={onLift} pending={pending} name={name} />
  return (
    <button type="button" onClick={onBlock} aria-label={`${blockLabel}: ${name}`} className={`btn-ghost text-rose-700 ${ROW_BTN}`}>
      <Ban size={15} aria-hidden="true" />{blockLabel}
    </button>
  )
}
