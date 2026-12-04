import { Link } from 'react-router-dom'
import { ExternalLink, Printer, QrCode } from 'lucide-react'
import { Modal } from '../../components/ui'
import CenterCard from './CenterCard'
import { cardUrl } from './centerUtils'

export default function StudentCardModal({ student, centerName, onClose }) {
  return (
    <Modal open onClose={onClose} title={`كارت ${student.name}`} icon={QrCode}
      footer={(
        <div className="grid w-full gap-2 sm:grid-cols-2">
          {/* ?view: the center previewing the page must not mark the student present — only a scan at the door does. */}
          <a href={`${cardUrl(student.token)}?view=1`} target="_blank" rel="noreferrer" className="btn-ghost"><ExternalLink size={16} aria-hidden="true" /> افتح صفحة الكارت</a>
          <Link to={`/app/center/cards?ids=${student.id}`} className="btn-primary"><Printer size={16} aria-hidden="true" /> اطبع الكارت</Link>
        </div>
      )}>
      <div className="flex justify-center overflow-x-auto"><CenterCard student={student} centerName={centerName} /></div>
      <p className="mt-4 text-center text-sm leading-6 text-ink-600">الطالب يقدر يفتح صفحة الكارت من الموبايل ويشوف حضوره ويحجز الكتب.</p>
    </Modal>
  )
}
