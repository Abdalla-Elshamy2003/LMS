import { Eye, EyeOff } from 'lucide-react'
import { Tag } from '../../components/ui'

/** Whether something shows on the public site. */
export default function VisibilityTag({ visible, long = false }) {
  return visible
    ? <Tag tone="success" icon={Eye}>{long ? 'ظاهر في الموقع' : 'ظاهر'}</Tag>
    : <Tag tone="neutral" icon={EyeOff}>{long ? 'مخفي من الموقع' : 'مخفي'}</Tag>
}
