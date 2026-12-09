# Droos design system reference (as observed in the existing frontend)

Documented **before** designing the Platform Subscription screens. Everything below was read from the real source
(`frontend/tailwind.config.js`, `frontend/src/index.css`, `frontend/index.html`, `components/Layout.jsx`,
`features/navigation/*`, `components/ui.jsx`, `components/marketing/*`, `pages/Home.jsx`, `pages/Contact.jsx`,
`pages/Leads.jsx`, `features/center/*`) and confirmed visually in the running app.

> **How the screenshots were produced (be aware of what is real).** The real React app was run locally on a
> second Vite instance (port 5180, `MANARAH_API_TARGET` env var only — no config edit) against a throw-away mock
> API that returns *fictional* users (`SUPER_ADMIN`, `TEACHER`, `CENTER_ADMIN`). The real `Layout`, `Sidebar`,
> `MarketingNav`, `PageHero`, `MarketingFooter`, fonts and compiled Tailwind CSS therefore render exactly as
> shipped. The **content area** of every proposed page was then injected into the DOM at capture time, and proposed
> sidebar entries were cloned from existing ones (tagged "جديد"). No project file was changed and nothing was
> authenticated against a real account. Details per screen are in `screen-inventory.md`.

## 1. Language, direction, fonts
- `<html lang="ar" dir="rtl">`; every screen is RTL. The sidebar is on the **right**.
- Body font: **Cairo** (400–900) with Tajawal / system fallback. Brand wordmark font: **Reem Kufi**. Both load from
  Google Fonts in `index.html`.
- Latin / numeric tokens inside Arabic text (plan names, references, emails, phone numbers) are wrapped `dir="ltr"`
  to avoid bidi reordering. Money is written `1,999 ج.م`.
- Tone of copy: Egyptian-friendly Arabic in product screens (e.g. "مفيش", "عايز"), clearer MSA-leaning in legal text.

## 2. Colour tokens (`tailwind.config.js`)
| Token | Values |
|---|---|
| `brand` | 50 `#f0f9ff` · 100 `#e0f2fe` · 200 `#bae6fd` · 300 `#7dd3fc` · 400 `#38bdf8` · 500 `#0ea5e9` · **600 `#0284c7` (primary)** · 700 `#0369a1` · 800 `#075985` · 900 `#0c4a6e` · 950 `#082f49` |
| `ink` (neutral slate) | 50 `#f8fafc` … 400 `#94a3b8` · 500 `#64748b` · 800 `#1e293b` · 900 `#0f172a` · 950 `#020617` |
| Status colours | Tailwind defaults: emerald (success), amber (warning/pending), rose (error/danger), sky (info), violet (accent) — used as `bg-X-50 text-X-700 border-X-200` chips |
| Page backgrounds | Dashboard `#f6f7fb` (body) · public pages `#f6fbff` |
| Sidebar | `bg-gradient-to-b from-brand-800 to-brand-950`; active item `bg-white/15 backdrop-blur`; inactive text `text-brand-100/70` |
| Dark hero banners (Center home) | `from-[#0b2e47] via-[#0a2335] to-[#05111c]` with blurred cyan blobs |

Shadows: `soft`, `glow` (brand ring + blue glow, used on primary buttons), `card`. Radii: `2xl` = 1rem, `3xl` = 1.5rem;
cards use `rounded-3xl`, inputs and buttons `rounded-2xl`, pills `rounded-full`.

## 3. Shared component classes (`src/index.css`)
`.card` (white, rounded-3xl, `shadow-card`, `border-ink-100/70`) · `.btn` + `.btn-primary` / `.btn-ghost` / `.btn-soft` ·
`.input` (rounded-2xl, brand focus ring) · `.label` · `.chip` (rounded-full pill) · `.gradient-text` · `.mesh-bg` ·
`.bg-dots` · `.glass`.

React primitives (`components/ui.jsx`): `Badge` (chip + border), `Avatar` (gradient initials), `ProgressBar`,
`ProgressRing`, `EmptyState`, `Spinner`, `PageLoader`, `Modal` (centred dialog, `bg-ink-950/40 backdrop-blur-sm`,
focus-trap), `stagger` / `fadeUp` motion variants. Icons: **lucide-react 0.441** only.

Recurring page patterns (copied by the mockups):
- **Stat tile:** `card p-5` + 44 px rounded icon tile (`bg-X-50 text-X-600`) + `text-2xl font-black` value + muted label.
- **Filter bar:** a `card` holding rounded chips (active = `bg-brand-600 text-white`) and an input.
- **Table:** `card overflow-x-auto p-0`, `text-xs text-ink-400` header row, `border-b border-ink-50` rows, totals row `bg-ink-50 font-black`.
- **List card:** `card p-5` with avatar, title, muted meta line, chip row, soft action button (as in `Leads.jsx`).
- **Hero banner:** gradient rounded-3xl block with a white pill CTA (Center home).

## 4. Public (marketing) shell
- `MarketingNav`: fixed, glass-blur header, max-w-7xl, logo right; links المميزات / باقات المدرسين / قصص نجاح /
  المدونة / من نحن / تواصل معنا; buttons "تسجيل الدخول" (ghost) and "سجّل الآن" (primary). Hamburger below `lg`.
- `PageHero` (inner pages): mesh background, blurred blobs, chip badge, 4xl–5xl `font-black` title with a
  `gradient-text` highlight word, muted subtitle.
- `MarketingFooter`: 5-column grid at `lg` (brand ×2, المنصة, الشركة, ابدأ الآن), legal links, © line, Latin wordmark.
- Home sections (in order): hero → teachers → packages → features ("منظومة كاملة") → AI → steps → trust → FAQ → final CTA.
  Section pattern: `max-w-7xl px-5 pt-24`, centred chip + `text-3xl sm:text-4xl font-black` heading + `text-ink-500` lede.
- Contact (`/contact`): `PageHero` + `max-w-6xl` 5-col grid: contact channel cards (col-span-2) and the form card (col-span-3).

## 5. Dashboard shell (`components/Layout.jsx`)
- Sidebar: fixed right, `w-64` (collapsible to `w-20`), brand block (academy/centre name or wordmark + subtitle),
  titled sections (`text-[11px] font-bold text-brand-200/60`), items `rounded-2xl px-4 py-2.5 text-sm font-semibold`
  with a 20 px icon, "طيّ القائمة" toggle at the bottom. Below `lg` it becomes a slide-in drawer.
- Header: sticky, `bg-[#f6f7fb]/80 backdrop-blur`; page title (`text-lg font-extrabold`) + "أهلاً {name} · {role}" on
  the right; global search, notification bell and a profile pill on the left. **Centre admins have no search or bell.**
- Main: `px-4 py-6 sm:px-6 lg:px-8`, content padded `lg:pr-64` for the sidebar.

### Sidebar structure per role (`features/navigation/navConfig.js`)
- **Admin / Super Admin:** الرئيسية (لوحة التحكم الكاملة، الحظر…، الرئيسية، التقارير) · السناتر والأدمنز · الإدارة الأكاديمية ·
  المحتوى والتقييم · العمليات · التواصل والتسويق (… **طلبات التواصل**) · **المالية (المدفوعات)** · النظام · الحساب.
- **Teacher:** نظرة عامة · التدريس · التقييم · متابعة الطلاب · التواصل · الحساب (الملف الشخصي، تسجيل الخروج).
- **Centre admin (`CENTER_ADMIN`):** اليوم · السنتر · الفلوس والكتب (الحسابات، الكتب والحجوزات) · الإعدادات (إعدادات السنتر) · الحساب.

Existing names to avoid colliding with: `/app/subscriptions` is **"أسعار الاشتراك"** (a teacher's *student* plan prices),
`/app/my-package` and `/app/bundles` are student/teacher **packages**, and the centre's **"الحسابات"** page is classroom
accounting (teacher shares, books). The platform-rental screens use new, distinct labels.

## 6. Responsive behaviour
Breakpoints are Tailwind defaults. Sidebar ↔ drawer at `lg` (1024). Stat grids are `grid-cols-2 lg:grid-cols-4`.
Pricing cards go 1 → 2 (`sm`) → 4 (`xl`) columns; tables scroll horizontally (`overflow-x-auto`). The mobile pricing
capture (390 px) hides the comparison table because the cards already carry every row.

## 7. Elements introduced by the mockups (not yet in the codebase)
Plan cards, plan comparison table, plan selection summary block, InstaPay payment block + receipt dropzone, status
timeline (reuses the app's chip/colour language), receipt viewer, usage meters (reuse the `ProgressBar` look), review /
reject modals (reuse `Modal`), settlement breakdown. Each reuses existing tokens; none introduces a new colour, font or
radius. The amber **"جديد"** sidebar tag and the **DEMO** watermark/pill exist only in the design references.
