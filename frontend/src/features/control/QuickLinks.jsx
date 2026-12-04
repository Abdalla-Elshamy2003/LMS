import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { Section } from '../../components/ui'
import { QUICK_LINKS } from './control.config'

export default function QuickLinks() {
  return (
    <Section title="شاشات تفصيلية">
      <ul className="flex flex-wrap gap-2">
        {QUICK_LINKS.map(({ to, label }) => (
          <li key={to}><Link to={to} className="btn-ghost">{label}<ExternalLink size={14} aria-hidden="true" /></Link></li>
        ))}
      </ul>
    </Section>
  )
}
