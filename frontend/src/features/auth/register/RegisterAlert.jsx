import { Link } from 'react-router-dom'
import { FormAlert } from '../fields'

/** A refused signup. When the email already has an account, it points to the sign-in that keeps the chosen course. */
export default function RegisterAlert({ error, conflict, loginHref }) {
  if (!error) return null
  return (
    <FormAlert>
      {error}
      {conflict && <> <Link to={loginHref} className="font-bold text-brand-700 underline">سجّل دخولك من هنا</Link></>}
    </FormAlert>
  )
}
