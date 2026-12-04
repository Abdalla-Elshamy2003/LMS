import { useParams, Link, Navigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { SITE, usePageMeta } from '../lib/seo'
import { findBlogPost, BLOG_POSTS } from '../lib/blogPosts'
import { fmtDate } from '../lib/format'
import { Underlined } from '../components/board/MarkerStroke'
import MarketingPage from '../features/marketing/MarketingPage'
import ArticleBody from '../features/marketing/ArticleBody'
import ClosingBand from '../features/marketing/ClosingBand'

const articleJsonLd = (post) => ({
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: post.title,
  description: post.excerpt,
  datePublished: post.date,
  articleSection: post.category,
  inLanguage: 'ar',
  mainEntityOfPage: `${SITE.url}/blog/${post.slug}`,
  publisher: { '@type': 'Organization', name: SITE.name, url: SITE.url },
})

export default function BlogPost() {
  const { slug } = useParams()
  const post = findBlogPost(slug)
  usePageMeta({
    title: post?.title,
    description: post?.excerpt,
    path: `/blog/${slug}`,
    jsonLd: post ? articleJsonLd(post) : undefined,
  })
  if (!post) return <Navigate to="/blog" replace />

  const related = BLOG_POSTS.filter((p) => p.slug !== slug).slice(0, 2)

  return (
    <MarketingPage>
      <article className="mx-auto max-w-[44rem] px-5 pb-16 pt-28 sm:pt-36">
        <Link to="/blog" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
          <ChevronRight size={16} aria-hidden="true" /> كل المقالات
        </Link>
        <h1 className="mt-3 text-3xl font-extrabold leading-snug text-ink-900 sm:text-[2.6rem] sm:leading-[1.3]">{post.title}</h1>
        <p className="mt-4 text-sm text-ink-500">
          <span className="font-semibold text-brand-700">{post.category}</span>
          <span aria-hidden="true"> · </span><time dateTime={post.date}>{fmtDate(post.date)}</time>
          <span aria-hidden="true"> · </span>{post.readTime}
        </p>
        <ArticleBody paragraphs={post.content} />
      </article>

      <div className="mx-auto max-w-[44rem] px-5 pb-20">
        <ClosingBand compact title={<>جاهز <Underlined ink="mint">تطبّق ده</Underlined> في مؤسستك؟</>} cta="ابدأ مجاناً" />

        {related.length > 0 && (
          <aside className="mt-14" aria-labelledby="related-posts">
            <h2 id="related-posts" className="text-xl font-bold text-ink-900">مقالات ذات صلة</h2>
            <ul className="mt-4 divide-y divide-ink-200 border-y border-ink-200">
              {related.map((p) => (
                <li key={p.slug} className="relative py-5">
                  <h3 className="text-lg font-bold text-ink-900 hover:text-brand-700"><Link to={`/blog/${p.slug}`} className="after:absolute after:inset-0">{p.title}</Link></h3>
                  <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-600">{p.excerpt}</p>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </MarketingPage>
  )
}
