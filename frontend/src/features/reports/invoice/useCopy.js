import { useState } from 'react'

/** Copies text to the clipboard and remembers, briefly, which key was copied. */
export function useCopy() {
  const [copied, setCopied] = useState('')
  const copy = (text, key) => navigator.clipboard?.writeText(text).then(() => { setCopied(key); setTimeout(() => setCopied(''), 1600) })
  return [copied, copy]
}
