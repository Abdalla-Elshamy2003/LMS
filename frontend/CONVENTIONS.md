# droos frontend conventions

Read this before changing anything under `frontend/src`. Product truth is in `/PRODUCT.md`; the visual direction
for public pages is in `/.impeccable/surfaces/`.

## The world: السبورة (the whiteboard)

The site is a tutoring-center whiteboard written in the logo's four marker inks.

- **Inks** (Tailwind families, defined once in `src/theme/tokens.js`): `brand` (blue, 600 = #0A6CFF), `mint` (400 = #12D6C5),
  `grape` (500 = #8B5CF6), `sun` (gold, 400 = #FBBF24), `ink` (navy-tinted neutrals, 900 = #0B1F4D).
  State colours stay `emerald` (success), `amber` (warning), `rose` (danger) and always come with a text label.
- Never type a hex colour or an arbitrary Tailwind colour (`bg-[#…]`) in a component. If a value is missing, it belongs in the tokens.
  `sky/blue/cyan/teal/violet/purple/indigo` are aliased to the inks for old code; new code names the ink (`brand`, `mint`, `grape`).
- **Type**: `font-display` (Baloo Bhaijaan 2) for headings and big numbers, `font-sans` (Rubik) for everything else,
  `font-marker` / `.marker-note` (Playpen Sans Arabic) for a few short handwritten notes on public pages only.
  Body text is `text-ink-600`+ on white; `text-ink-400` is the lightest allowed (placeholders, captions). No text below 11px.
- **Shape**: buttons are pills (`.btn-*`), inputs `rounded-xl`, cards `rounded-2xl`, large surfaces `rounded-3xl`.
- **Board components** (`components/board`): `MarkerStroke`, `Circled`, `Underlined` (strokes that draw once), `Pinned` (paper held by a magnet),
  `GhostCell` (a drawn empty slot). CSS in `src/styles/board.css`: `.board`, `.ink-field`, `.pinned`, `.ghost-cell`, `.marker-note`.
- **Public pages (Persuade)** use the board at full strength: white board ground, pinned sheets, marker strokes on key words, `ink-field` bands.
- **App screens (Operate)** are a clean working product first. The world lends only type, palette, density and one signature move per screen
  (for example a pinned "today" sheet or one underlined figure). No decorative strokes scattered around, no tilted data.

### Banned (these read as generated UI)
Gradient text; glass/blur as decoration; blurred colour blobs; a small label/chip above a heading (kicker/eyebrow); grids of identical
icon + title + text cards as page structure; cards inside cards; a coloured bar down one side of a card; tilt-on-hover on data;
emoji as icons; `bg-gradient-*` on buttons, avatars or icon tiles (flat ink colours instead); looping decorative animation.

## Motion
- Presets live in `components/ui/motion.js` (`fadeUp`, `stagger`, `reveal`, `EASE_OUT`). Do not hand-write new entrance variants.
- App: 150 to 250ms, state changes only. Public: one authored moment per section (a stroke drawing, sheets pinning in), ease-out, never looping.
- Everything respects `prefers-reduced-motion` (global CSS + `MotionConfig reducedMotion="user"` already handle the common cases).

## Code structure
- `src/theme` tokens · `src/styles` global CSS · `src/components/ui` shared kit (import from `components/ui` only) ·
  `src/components/board` whiteboard pieces · `src/hooks` shared hooks · `src/lib` pure helpers and API client ·
  `src/features/<name>` everything belonging to one feature · `src/pages` thin route components.
- **Single responsibility**: a page file composes sections; it does not hold data tables, forms and modals inline. Extract each into its own
  component file in the feature folder. Target under 250 lines per file; nothing above 400.
- **Data**: load with `useResource(url, { params })` and write with `useAction(fn)` from `hooks/useResource.js`. Do not hand-roll
  `useEffect` + `api.get` + `useState` triples. Render loading/error/empty with `<Resource>` / `Skeleton` / `ErrorState` / `EmptyState`.
- **DRY**: before writing markup, check the kit: `PageHero` (shell), `Card`, `Section`, `StatTile`, `Field`, `Hero`/`HeroFact`, `Tag`, `Badge`, `Avatar`, `Modal`,
  `ProgressBar`, `ProgressRing`, `EmptyState`, `ErrorState`, `Skeleton`, `SkeletonList`, `Spinner`. Constant data (labels, option lists,
  column definitions) lives in a module-level constant or a `*.config.js`, not inside JSX. If three places share markup, extract it.
- **Open for extension**: components take data and callbacks through props; no role checks or API calls buried inside presentational pieces.
  Variants are a `tone`/`size` prop mapped through a lookup object, never a chain of ternaries on class strings.
- Behaviour, routes, API calls, request payloads, role rules and Arabic copy facts must not change. Wording may be tightened only.
- No new dependencies.

## Dashboard building blocks (one way to do each thing)

- **Page header: `components/shell/PageHero.jsx`.** Every `/app` route starts with exactly one `<PageHero />`. With no props it takes the
  title, one-line description and page group from the menu item (`group` + `description` on each item in `features/navigation/navConfig.js`)
  and the picture from the user's role (`artFor(layout, group)` in `lib/illustrations.js`). Override `title`/`group` only on detail pages.
  Page-level buttons go in `actions`. It renders the page's only `h1`; the top bar shows the menu section and page name, not a heading.
  Dashboards use `features/dashboard/DashboardBanner` (`variant="welcome"`, taller, with 2-3 `HeroFact`s from data already loaded).
  New page? Add its menu item with `group` and `description`; new role or group? Generate its art in the same frame and add it to `PAGE_ART`.
- **Tables: `features/_shared/DataTable.jsx`, always.** No hand-built `<table>` outside print views, no div grids pretending to be tables.
  Set `topic` (empty-state art), `empty` (title/hint/action), 1-2 `primary` columns (they head the stacked record on phones), `pageSize` for long
  client lists, `maxHeight={null}` inside modals.
- **Empty states: `EmptyState topic="…"`** (students, courses, exams, payments, attendance, messages, search, generic); `compact` in small panels.
- **Cards: flat.** `Card` (border, no shadow), `mark` adds the droos D (`components/brand/LeafMark.jsx`) in the card's ink; `StatTile` always
  carries it. Shadows exist only as `shadow-float` on layers that float (modal, menus, search popover, tour). `Pinned` in the app is `flat`.
- **Modals: `components/ui/Modal.jsx`, always** (portalled to `<body>`, z-60). Give it an `icon`, put the actions in `footer`
  (submit buttons use `form="<form id>"`), never nest a scroll box inside it. `dismissable={false}` for steps the user must answer.
- **Tour: `features/tour/`.** Steps per layout live in `tourContent.js` (≤ 6 stops, each pointing at a menu id or a `data-tour` target).
  Bump `TOUR_VERSION` when the tour changes enough that everyone should see it again.
  Progress (furthest step seen, finished or not) is saved per user in localStorage and shown in the sidebar by
  `TourProgress` (passed to `Sidebar` as `footer`), which starts, resumes or replays the tour.

## Accessibility and RTL
- Use logical utilities (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`) instead of left/right ones.
- Wrap phone numbers, codes, emails and money in `<bdi dir="ltr">` or `dir="ltr"` spans.
- Every control has a visible label or `aria-label`; icons are `aria-hidden`; touch targets are at least 44px; focus stays visible.
- Images: `alt`, `width`/`height`, `loading="lazy"` and `decoding="async"` unless above the fold.

## SEO (public pages)
Call `usePageMeta({ title, description, path })` from `lib/seo.js` at the top of every public page; one `<h1>` per page; headings in order.

## Checks before finishing
`npx vite build` must pass, and `git status` must not show files you did not mean to touch.
