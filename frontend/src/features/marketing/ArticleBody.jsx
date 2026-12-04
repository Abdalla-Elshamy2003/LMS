/** Turns the `**bold**` runs of a blog paragraph into <strong>. Posts are plain strings in lib/blogPosts.js. */
function renderInline(text) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 === 1 ? <strong key={i} className="font-bold text-ink-900">{part}</strong> : part))
}

/** Long-form reading text at a comfortable measure. */
export default function ArticleBody({ paragraphs }) {
  return (
    <div className="mt-8 space-y-6 text-[17px] leading-[2] text-ink-700">
      {paragraphs.map((p, i) => <p key={i}>{renderInline(p)}</p>)}
    </div>
  )
}
