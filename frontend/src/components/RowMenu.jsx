import { Pencil, Trash2 } from 'lucide-react'
import ActionMenu from './ActionMenu'

/** The "three dots" menu on a row with the two usual actions: edit and delete. */
export default function RowMenu({ label, onEdit, onDelete }) {
  return (
    <ActionMenu label={label} items={[
      { label: 'تعديل', icon: Pencil, onClick: onEdit },
      { label: 'حذف', icon: Trash2, onClick: onDelete, danger: true },
    ]} />
  )
}
