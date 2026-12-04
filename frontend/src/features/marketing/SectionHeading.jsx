/** A section's heading and its one line of context, set at the start edge like writing on the board. */
export default function SectionHeading({ title, text, className = '' }) {
  return (
    <div className={`max-w-2xl ${className}`}>
      <h2 className="text-3xl font-extrabold leading-tight text-ink-900 sm:text-4xl">{title}</h2>
      {text && <p className="mt-3 text-lg leading-relaxed text-ink-600">{text}</p>}
    </div>
  )
}
