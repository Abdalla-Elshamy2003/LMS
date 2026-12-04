import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import PageHero from '../components/marketing/PageHero'
import { Underlined } from '../components/board/MarkerStroke'
import { usePageMeta } from '../lib/seo'
import { BLOG_POSTS } from '../lib/blogPosts'
import { fmtDate } from '../lib/format'
import MarketingPage from '../features/marketing/MarketingPage'

export default function Blog() {
  usePageMeta({
    title: 'المدونة',
    description: 'مقالات دروس في إدارة التعليم: تقليل الغياب، إعداد الامتحانات بالذكاء الاصطناعي، والتواصل مع أولياء الأمور.',
    path: '/blog',
  })
  return (
    <MarketingPage>
      <PageHero title={<>مقالات في <Underlined>إدارة التعليم</Underlined></>} subtitle="أفكار ونصائح عملية لكل من يدير مؤسسة تعليمية." />

      <section className="mx-auto max-w-3xl px-5 pb-20 pt-8 sm:pb-28">
        <ul className="divide-y divide-ink-200 border-y border-ink-200">
          {BLOG_POSTS.map((post) => (
            <li key={post.slug}>
              <article className="group relative py-8">
                <p className="text-sm text-ink-500">
                  <span className="font-semibold text-brand-700">{post.category}</span>
                  <span aria-hidden="true"> · </span><time dateTime={post.date}>{fmtDate(post.date)}</time>
                  <span aria-hidden="true"> · </span>{post.readTime}
                </p>
                <h2 className="mt-2 text-2xl font-bold leading-snug text-ink-900 group-hover:text-brand-700">
                  <Link to={`/blog/${post.slug}`} className="after:absolute after:inset-0">{post.title}</Link>
                </h2>
                <p className="mt-2 max-w-[68ch] leading-loose text-ink-600">{post.excerpt}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">اقرأ المقال <ArrowLeft size={15} aria-hidden="true" /></span>
              </article>
            </li>
          ))}
        </ul>
      </section>
    </MarketingPage>
  )
}
