import { Field } from '../../components/ui'

const WIDE = 'sm:col-span-2'

/** A labelled text input. `wide` spans both columns of a two-column form grid. */
export function TextField({ label, hint, required, wide, ...input }) {
  return (
    <Field label={label} hint={hint} required={required} className={wide ? WIDE : ''}>
      {(p) => <input className="input" {...p} {...input} />}
    </Field>
  )
}

export function TextAreaField({ label, hint, wide, ...input }) {
  return (
    <Field label={label} hint={hint} className={wide ? WIDE : ''}>
      {(p) => <textarea className="input" {...p} {...input} />}
    </Field>
  )
}
