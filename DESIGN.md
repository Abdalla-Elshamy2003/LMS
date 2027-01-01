---
name: دروس / droos
description: A tutoring-center whiteboard written in the logo's four marker inks, on navy-tinted neutrals.
colors:
  marker-blue: "#0A6CFF"
  marker-blue-hover: "#0052D6"
  royal-ink-field: "#0A3DBF"
  blue-wash: "#EEF5FF"
  blue-wash-hover: "#D9E8FF"
  blue-focus: "#1F75FF"
  marker-mint: "#12D6C5"
  mint-selection: "#A1F3E9"
  mint-deep: "#0C5D59"
  marker-grape: "#8B5CF6"
  grape-deep: "#5029A1"
  marker-gold: "#FBBF24"
  gold-deep: "#84470F"
  navy-ink: "#0B1F4D"
  navy-deepest: "#07142F"
  ink-800: "#1A2643"
  ink-700: "#2D3954"
  ink-600: "#414E69"
  ink-500: "#56647F"
  ink-400: "#66758F"
  ink-300: "#B9C5DA"
  ink-200: "#D8E0EE"
  ink-100: "#EBF0F8"
  page-ground: "#F5F8FD"
  board-white: "#FFFFFF"
  board-ghost: "#EEF3FA"
  board-tray: "#C9D3E3"
  danger: "#e11d48"
  danger-hover: "#be123c"
typography:
  display:
    fontFamily: "'Baloo Bhaijaan 2', Rubik, sans-serif"
    fontSize: "clamp(3.75rem, 6.2vw, 5.5rem)"
    fontWeight: 800
    lineHeight: 1.3
  headline:
    fontFamily: "'Baloo Bhaijaan 2', Rubik, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 800
    lineHeight: 1.25
  title:
    fontFamily: "'Baloo Bhaijaan 2', Rubik, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.25
  section-title:
    fontFamily: "'Baloo Bhaijaan 2', Rubik, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.56
  stat-figure:
    fontFamily: "'Baloo Bhaijaan 2', Rubik, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1
    fontFeature: "'tnum'"
  body:
    fontFamily: "Rubik, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  body-lead:
    fontFamily: "Rubik, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.78
  label:
    fontFamily: "Rubik, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.33
  marker-note:
    fontFamily: "'Playpen Sans Arabic', 'Baloo Bhaijaan 2', cursive"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  focus: "6px"
  xl: "12px"
  sheet: "14px"
  2xl: "16px"
  3xl: "24px"
  full: "9999px"
spacing:
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
components:
  button-primary:
    backgroundColor: "{colors.marker-blue}"
    textColor: "{colors.board-white}"
    typography: "{typography.body}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.marker-blue-hover}"
  button-soft:
    backgroundColor: "{colors.blue-wash}"
    textColor: "#0A3DBF"
    rounded: "{rounded.full}"
    padding: "10px 20px"
    height: "44px"
  button-soft-hover:
    backgroundColor: "{colors.blue-wash-hover}"
  button-ghost:
    backgroundColor: "{colors.ink-100}"
    textColor: "{colors.ink-800}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{colors.ink-200}"
  button-outline:
    backgroundColor: "{colors.board-white}"
    textColor: "{colors.navy-ink}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
    height: "44px"
  button-outline-hover:
    backgroundColor: "{colors.navy-ink}"
    textColor: "{colors.board-white}"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.board-white}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
    height: "44px"
  button-danger-hover:
    backgroundColor: "{colors.danger-hover}"
  button-sm:
    padding: "6px 14px"
    height: "36px"
  button-lg:
    padding: "12px 28px"
    height: "52px"
  input:
    backgroundColor: "{colors.board-white}"
    textColor: "{colors.navy-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "10px 16px"
    height: "44px"
  card:
    backgroundColor: "{colors.board-white}"
    textColor: "{colors.navy-ink}"
    rounded: "{rounded.2xl}"
    padding: "20px"
  chip:
    backgroundColor: "{colors.ink-100}"
    textColor: "{colors.ink-700}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  pinned-sheet:
    backgroundColor: "{colors.board-white}"
    textColor: "{colors.navy-ink}"
    rounded: "{rounded.sheet}"
  ghost-cell:
    backgroundColor: "{colors.page-ground}"
    textColor: "{colors.ink-500}"
    rounded: "{rounded.sheet}"
    padding: "16px"
  ink-banner:
    backgroundColor: "{colors.royal-ink-field}"
    textColor: "{colors.board-white}"
    rounded: "{rounded.3xl}"
    padding: "32px"
  nav-rail:
    backgroundColor: "{colors.navy-ink}"
    textColor: "{colors.blue-wash-hover}"
    width: "256px"
  nav-item-active:
    backgroundColor: "{colors.marker-mint}"
    textColor: "{colors.navy-deepest}"
    rounded: "{rounded.xl}"
    height: "44px"
  table-header:
    backgroundColor: "{colors.page-ground}"
    textColor: "{colors.ink-600}"
    typography: "{typography.label}"
    padding: "10px 16px"
---

# Design System: دروس / droos

## Overview

**Creative North Star: "السبورة / The Whiteboard"**

The whole product is the teacher's whiteboard at the tutoring center, written in the four inks of the droos logo: blue, mint, grape and the gold dot, with navy for text. The ground is a white board that still carries the faint ghosts of an earlier lesson; things are pinned to it with flat round magnets, free slots are drawn as dashed cells instead of being left blank, and the words that matter get circled or underlined by a marker stroke that draws itself once. Headings are set in a rounded, tubular face that echoes the logotype, and a marker hand adds a few short notes.

The world runs at two strengths. Public pages (Persuade) use it in full: board ground inside its thick aluminium frame, pinned sheets with a slight tilt, marker strokes on key words, handwritten notes, and full-colour ink fields for bands and closings. App screens (Operate) are a clean working product first: they take the type, the palette, the density and exactly one signature move per screen, such as an ink banner, a pinned "today" sheet, or one underlined figure. Data is never tilted and strokes are never scattered.

This system replaces the earlier sky-blue, glass-panel look entirely. Old Tailwind hue names (sky, blue, cyan, teal, indigo, violet, purple) are aliased to the logo inks in the theme so a stray legacy class cannot bring that look back.

**Key Characteristics:**
- Four logo inks on navy-tinted neutrals; no pure grey and no black anywhere.
- White board ground, paper sheets held by magnets, dashed ghost cells for empty slots.
- Hand-drawn SVG marker strokes with round caps that draw once, in writing order.
- Pill buttons, soft navy-tinted shadows, generous radii.
- Arabic, right-to-left by default, phone first, 44px touch targets.
- Flat ink colour on controls; state colours always paired with a text label.

## Colors

Four saturated marker inks taken from the logo, laid on white and on a ladder of navy-tinted neutrals. Each ink is a full 50 to 950 scale in `frontend/src/theme/tokens.js`; the entries below are the steps the build leans on.

### Primary
- **Marker Blue** (`marker-blue`, brand 600): the one action colour. Primary buttons, active filter chips, links on hover, progress fills, the caret and form accent, the default magnet. Its hover step is `marker-blue-hover` (brand 700), which is also the solid colour of the «دروس» wordmark on light grounds; focus rings use `blue-focus` (brand 500).
- **Royal Ink Field** (`royal-ink-field`, brand 800): the board flipped to its inked side. Ink banners in the app, coloured bands on public pages, and the background every generated illustration is painted on.
- **Blue Wash** (`blue-wash`, brand 50) with `blue-wash-hover` (brand 100): soft buttons, brand tags, icon tiles, the input focus halo, table row hover at 40% strength.

### Secondary
- **Marker Mint** (`marker-mint`, mint 400): the highlighter. The circle around the headline's key words, ticks on done items, the active item in the navy navigation rail, the tour's spotlight ring. `mint-selection` (mint 200) is the text selection colour; `mint-deep` (mint 800) is mint as text on a mint wash.

### Tertiary
- **Marker Grape** (`marker-grape`, grape 500): the second voice. Arrows and the handwritten notes beside them, grape magnets and tags. `grape-deep` (grape 800) is its text step.
- **Marker Gold** (`marker-gold`, sun 400): the logo's dot. The accent dot of the «دروس.» wordmark, default underlines, the "back to main administration" button, gold magnets. `gold-deep` (sun 800) is its text step.

### Neutral
- **Navy Ink** (`navy-ink`, ink 900): headings, primary text, the navigation rail, the outline button, the navy ink field. `navy-deepest` (ink 950) is used for scrims at 50 to 62% and for text on mint.
- **Ink 800 / 700 / 600** : body text on white. Ink 600 is the default for paragraphs and labels in tables.
- **Ink 500** (`ink-500`): secondary text, descriptions, hints, ghost-cell text.
- **Ink 400** (`ink-400`): the lightest text allowed, for placeholders and captions only.
- **Ink 300 / 200 / 100** : input borders and scrollbar thumbs (300), card borders and dividers (200), ghost buttons, skeletons and progress tracks (100).
- **Page Ground** (`page-ground`, ink 50): the app background behind white cards, table headers, disabled inputs.
- **Board White** (`board-white`): the board, cards, sheets, inputs. `board-ghost` and `board-tray` are the theme's erased-ink and aluminium tints; the frame and tray themselves are drawn in flat pale aluminium with ink 300 lines.

### State
Success, warning and danger stay Tailwind's own emerald, amber and rose so they mean the same thing everywhere. Tags use the 50 step as ground with the 800 step as text; the danger button and unread counter use rose 600 (`danger`), hovering to rose 700.

### Named Rules
**The Four Inks Rule.** Every colour on screen is one of the logo's four inks, a navy-tinted neutral, or a labelled state colour. A component never types a hex value or an arbitrary Tailwind colour; a missing value is added to the tokens file.

**The Flat Ink Rule.** Buttons, avatars, icon tiles, tags, magnets, ink fields and the wordmark are a single flat ink. The only gradient in the system is the board's own erased-ink wash; nothing placed on the board carries one.

**The Labelled State Rule.** Colour never carries a status alone. Every state tag has its words; colour only reinforces them.

## Typography

**Display Font:** Baloo Bhaijaan 2 (with Rubik, sans-serif), variable 400 to 800
**Body Font:** Rubik (with system-ui, sans-serif), variable 300 to 900
**Marker Font:** Playpen Sans Arabic (with Baloo Bhaijaan 2, cursive), variable 100 to 800

All three are self-hosted as Arabic and Latin woff2 subsets with `font-display: swap`.

**Character:** A rounded, tubular display face that repeats the logotype's shape at heading size, over a calm, slightly rounded text face that stays legible in dense staff tables. The marker hand is the teacher's own writing on the board, used sparingly.

### Hierarchy
- **Display** (800, clamp(3.75rem, 6.2vw, 5.5rem) on desktop and clamp(2.5rem, 10.8vw, 3.75rem) on phones, line-height 1.3): the public hero headline only. The tall line-height leaves room for the circled words.
- **Headline** (800, 2.75rem, 2rem on phones, line-height 1.25): section headings on public pages. Stands alone, with no label above it.
- **Title** (800, 1.75rem, 1.5rem on phones, line-height 1.25): the page title of an app screen and ink-banner headings. The sticky app bar repeats the page name at 1.25rem.
- **Section Title** (700, 1.125rem): the heading of a card or section in the app; also empty-state titles.
- **Stat Figure** (800, 1.875rem, line-height 1, tabular numerals): the big number in a stat tile; hero counters go up to 2.25rem and appear only for live figures of 10 or more.
- **Body** (400, 0.875rem, line-height 1.43): the working size of the app: table cells, descriptions, form text. Descriptions cap at 42rem.
- **Body Lead** (400 to 500, 1rem to 1.25rem, line-height 1.75 to 2): paragraphs on public pages, capped at about 34rem.
- **Label** (600, 0.75rem): table headers, tags, field hints, small buttons. 11px is the smallest size in screen UI.
- **Marker Note** (600, 1.25rem to 1.875rem, usually rotated 2 to 6 degrees): a few handwritten words beside something on the board, or the underlined label that heads a list written on it.

### Named Rules
**The Three Voices Rule.** Baloo Bhaijaan 2 for headings and big numbers, Rubik for everything else, Playpen Sans Arabic for short handwritten notes on public pages only. The marker hand never sets a sentence, a control or anything in the app.

**The Lined-Up Numbers Rule.** Tables and stats use tabular numerals. Phone numbers, codes, emails and money sit in left-to-right isolated runs inside the Arabic text.

## Layout

Right-to-left throughout, written with logical properties (start and end, never left and right).

**Public pages.** Full-width board sections with content held in an 82rem column (20px side padding on phones, 32px from `sm`, 40px from `xl`). The hero is an asymmetric two-column grid (1fr to 0.6fr) from `lg`: headline, lead and actions at the start, the pinned "today" sheets at the end; it stacks to one column on phones. A framed board section takes 28px side padding on phones so content clears the frame. Sections are separated by 96px to 128px of space. Pinned sheets sit in a two-column grid with 16 to 20px gaps, with at most one ghost cell in a row. Feature lists are written straight on the board: a sticky 22rem heading column beside groups of ticked items in two columns, each group headed by an underlined marker note, never boxed into cards.

**App shell.** A fixed navy rail at the inline start (256px, collapsible to 80px icons) from `lg`; below `lg` it becomes a 288px drawer (max 85vw) that springs in over a navy scrim. A sticky white app bar carries the page name, a one-line greeting, search, notifications, the tour button and the profile pill. Main content has 16px side padding on phones, 24px from `sm`, 32px from `lg`, and 24px above and below.

**Density.** Built on Tailwind's 4px scale. The working gaps are 8px and 12px inside components, 16px between related blocks, and 16, 20 or 24px of card padding (20px on phones, 24px from `sm`). Staff tables use 16px by 12px cells, or 16px by 10px when dense, with a sticky header and a 70vh scroll region.

**Breakpoints.** Tailwind defaults: 640, 768, 1024, 1280px. Modals are bottom sheets below 640px and centred dialogs above.

## Elevation & Depth

Hybrid, and quiet. The app is tonal first: white cards with a 1px ink 200 border sit on the ink 50 page ground, and the shadow under them is barely there. Real depth is kept for things that are physically on top of the board: pinned sheets, their magnets, modals and the tour card. Every shadow is tinted navy (rgba 11, 31, 77), never neutral black, and is soft and offset downward.

### Shadow Vocabulary
- **Soft** (`box-shadow: 0 1px 2px rgba(11,31,77,0.06), 0 6px 16px -6px rgba(11,31,77,0.12)`): every card at rest.
- **Card** (`box-shadow: 0 1px 2px rgba(11,31,77,0.05), 0 10px 24px -12px rgba(11,31,77,0.16)`): an interactive card on hover.
- **Glow** (`box-shadow: 0 1px 2px rgba(10,61,191,0.24), 0 10px 22px -10px rgba(10,108,255,0.55)`): the primary button only; a blue cast under the pill.
- **Pin** (`box-shadow: 0 2px 3px rgba(11,31,77,0.10), 0 14px 22px -14px rgba(11,31,77,0.35)`): a sheet held to the board by its magnet.
- **Lift** (`box-shadow: 0 4px 6px rgba(11,31,77,0.08), 0 22px 34px -18px rgba(11,31,77,0.38)`): a pinned sheet lifted on hover or focus, modals, the tour card, rail tooltips.
- **Magnet** (`box-shadow: 1px 3px 4px rgba(11,31,77,0.28)`): the small cast under a magnet.

### Named Rules
**The On-The-Board Rule.** Depth means a thing is physically on the board. Cards rest almost flat; only sheets, magnets and dialogs cast a real shadow, and the shadow is always navy.

## Shapes

Round, like a marker tip. Buttons, chips, tags, avatars, icon buttons and progress bars are full pills. Inputs, navigation items and icon tiles have gently curved corners (12px). Pinned sheets and ghost cells share one paper radius (14px). Cards are softer (16px) and large surfaces such as modals, ink banners and the tour card softer still (24px). Focus outlines round to 6px.

Borders are 1px in ink 200 on cards and sheets and ink 300 on inputs. The outline button is the one 2px border (navy). A dashed 2px ink 300 border means "free slot" and nothing else. Marker strokes are SVG paths with round caps and joins and a non-scaling width of about 3.4 to 6px: circle, underline, scribble, arrow, pointer and tick. A magnet is a flat 20px dot in one of the four inks, with no highlight, centred 9px above the sheet's top edge.

The board's frame is a thick aluminium rim drawn over a board section, not a card around its content: an 11px flat pale-aluminium band with a 1px ink 300 line on its outer and inner edge. The marker tray that closes a board is a flat 14px aluminium bar with the same ink 300 line and softer bottom corners (10px), carrying the four logo markers as flat ink bodies with darker caps.

## Components

### Buttons
One shape, a few weights. Confident and friendly, never glossy.
- **Shape:** full pill, 44px minimum height, 10px by 20px padding, 0.875rem semibold Rubik, 8px gap to an icon. Small is 36px high (6px by 14px, 0.75rem); large is 52px (12px by 28px, 1rem).
- **Primary:** Marker Blue with white text and the Glow shadow; hovers to brand 700 and rises 1px on hover-capable devices.
- **Soft:** Blue Wash with brand 800 text; hovers to brand 100 and rises 1px. The quiet companion to primary and the retry action.
- **Ghost:** ink 100 with ink 800 text; hovers to ink 200. Secondary actions, pagination, "clear filters".
- **Outline:** white with a 2px navy border; inverts to navy with white text on hover.
- **Danger:** rose 600 with white text; hovers to rose 700.
- **States:** pressing scales to 0.98; disabled is 50% opacity with no pointer events; transitions take 200ms on the shared ease-out curve; focus shows the global 3px brand 500 outline at 3px offset.
- **Icon button:** a 44px white disc with an ink 200 border; border and icon turn blue on hover.

### Chips and Tags
- **Tag:** pill, 4px by 12px, 0.75rem semibold, an ink 50 step ground with the ink 800 step as text. Tones: neutral, brand, mint, grape, sun, success, warning, danger. An optional 13px icon leads.
- **Filter chip:** a 36px pressed-button pill. Off is white with an ink 300 border and ink 700 text; on is solid Marker Blue with white text.
- **Avatar:** a disc with white initials in Baloo bold on one flat ink (Marker Blue by default), or a photo. Flat colour only.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** white on the ink 50 page ground.
- **Shadow Strategy:** Soft at rest; interactive cards rise 2px, take a brand 300 border and the Card shadow.
- **Border:** 1px ink 200.
- **Internal Padding:** 20px, 24px from `sm`; stat tiles 16px and 20px.
- **Stat tile:** label in semibold ink 600, a 36px icon tile in an ink wash at the end, then the figure in Baloo 800 at 1.875rem. A number counts up once; any other value is shown exactly as given.
- **Section:** a card with a Section Title heading whose level is set to fit the page outline.
- Cards are never nested inside cards.

### Inputs / Fields
- **Style:** white, 1px ink 300 border, 12px radius, 44px minimum height, 10px by 16px padding, ink 400 placeholder.
- **Hover / Focus:** border darkens to ink 400 on hover; focus turns the border brand 500 with a 4px brand 100 ring.
- **Error / Disabled:** an invalid field takes a rose 500 border and rose 100 ring with a semibold rose 700 message beneath; disabled is ink 50 ground with ink 500 text.
- **Field:** a semibold ink 700 label above, then the control, then a hint (0.75rem ink 500) or the error, wired with `aria-describedby`.

### Navigation
- **Rail:** solid Navy Ink. Section headings are 0.75rem bold in brand 200; items are 44px high, 12px radius, semibold 0.875rem in brand 100, with a 10% white wash on hover. The active item sits on a solid Marker Mint pill with ink 950 text, and the pill slides between items. Collapsed, it shows icons with navy tooltips.
- **Brand:** the book mark beside the «دروس» wordmark in Baloo bold, solid brand 700 on light grounds and white on dark, always with its Marker Gold dot. The mark casts a soft blue shadow on light grounds and a navy one on dark.
- **App bar:** sticky, white, 1px ink 200 bottom border; page name in Baloo 800 at 1.25rem.
- **Tabs:** an underlined row on an ink 200 baseline; the selected tab has a 2px Marker Blue underline and brand 700 text; arrow keys follow the reading direction.
- **Pagination:** two 44px ghost discs around a tabular "page / pages" counter.

### Data Table
The one table for staff screens. A card with a sticky ink 50 header (0.75rem semibold ink 600), ink 100 row dividers, ink 700 cells and a faint blue wash on row hover. Sortable headers are buttons with an arrow that turns brand 700 when active. Loading shows skeleton rows shaped like the table; empty and error states replace the body. Missing values show a dash, never a zero.

### Modal and Tour
- **Modal:** white, 24px radius, Lift shadow, over an ink 950 scrim at 50%; a bottom sheet on phones. Enters by sliding up 24px in 220ms.
- **Tour:** dims the page with ink 950 at about 62%, cuts a window around one target ringed in 3px Marker Mint, and explains it in a 340px white card (24px radius, Lift shadow). The step title is underlined once in gold marker: the tour's signature move. Welcome and closing steps carry an illustration.

### Signature: Pinned Sheet
A sheet of paper held to the board by a magnet: white, 1px ink 200 border, 14px radius, Pin shadow, a magnet in one of the four inks, and a tilt of a degree or two. Interactive sheets straighten and lift 4px onto the Lift shadow on hover and focus (350ms). Public pages only, plus at most one "today" sheet in the app; sheets holding data are not tilted.

### Signature: Ghost Cell
A free slot, drawn rather than left blank: 2px dashed ink 300 border, 14px radius, a 60% ink 50 wash and ink 500 text, optionally with a short marker note.

### Signature: Marker Stroke
Circle, underline, scribble, arrow and tick, drawn in an ink (mint for circles, gold for underlines by default). Each draws once by `stroke-dashoffset` when it first scrolls into view, over 450 to 900ms on the ease-out curve, staggered in writing order. Because the stroke keeps its width however the shape is stretched, its dash length is measured on screen once laid out, so the draw neither finishes early nor leaves a gap. With reduced motion the finished stroke is simply shown. Always decorative and hidden from assistive tech.

### Signature: Ink Banner and Ink Field
The board flipped to its coloured side. A flat brand 800 (or navy) field with white text and brand 100 body copy, with no gradient or glow; in the app it is a 24px-radius banner that opens a section. An optional generated illustration sits at the end, full height: a 96px strip on phones and 36% of the banner from `sm`, with both side edges faded out by a linear mask so it meets the field without a seam. A dotted 28px grid may sit on dark fields.

### States
- **Empty:** centred illustration (or a 28px icon in a blue-wash tile), a Baloo title, one line of hint, and the action that fills the space.
- **Error:** a rose icon tile, the message in semibold navy, and a soft "retry" button.
- **Loading:** ink 100 skeleton blocks shaped like the coming content with a white shimmer, or a brand ring spinner.

### Illustration
Generated flat illustrations live in `frontend/public/illustrations` and are registered in `frontend/src/lib/illustrations.js`; the prompt behind each one is kept in `frontend/illustration-prompts`, outside the published folder. They are painted on Royal Ink Field blue in the four inks with navy outlines and no text, and are illustrative only, never presented as photos of real people.

### Motion
One curve everywhere: `cubic-bezier(0.16, 1, 0.3, 1)`. In the app, motion is 150 to 250ms and marks state changes only (hover, focus, page change, dialog). On public pages each section has one authored moment: a stroke drawing, or sheets fading up 12 to 20px with a 50ms stagger. Nothing decorative loops; the skeleton shimmer is the only keyframe the theme defines beside the stroke draw. Reduced motion collapses every animation and shows strokes finished.

## Do's and Don'ts

### Do:
- **Do** take every colour from `frontend/src/theme/tokens.js` by ink name (`brand`, `mint`, `grape`, `sun`, `ink`).
- **Do** set headings and big numbers in Baloo Bhaijaan 2 and everything else in Rubik.
- **Do** keep body text at ink 600 or darker on white; ink 400 is for placeholders and captions only.
- **Do** make buttons pills with a 44px minimum height, inputs 12px-radius, cards 16px, large surfaces 24px.
- **Do** give each app screen at most one signature move from the board: an ink banner, one pinned sheet, or one underlined figure.
- **Do** draw an empty slot as a ghost cell or an empty state that names what belongs there.
- **Do** let marker strokes draw once, in writing order, at their measured on-screen length, and show them finished under reduced motion.
- **Do** tint every shadow navy and keep cards nearly flat.
- **Do** pair every state colour with a text label.
- **Do** use logical start and end utilities, and isolate phone numbers, codes and money as left-to-right runs.

### Don't:
- **Don't** bring back the sky-blue and glass look: no glass panels, no backdrop blur, no blurred colour blobs.
- **Don't** use gradient text, or a gradient on a button, avatar, icon tile, magnet, ink field or the wordmark.
- **Don't** put a small label or chip above a heading; a heading stands alone.
- **Don't** build a page from a grid of identical icon, title and text cards, or nest a card inside a card.
- **Don't** put a coloured bar down one side of a card.
- **Don't** tilt data, or tilt anything on hover; only pinned sheets tilt, and they straighten when touched.
- **Don't** scatter marker strokes or handwritten notes through app screens; the marker hand stays on public pages.
- **Don't** loop decorative animation; only loading spinners and skeleton shimmer repeat.
- **Don't** use emoji as icons.
- **Don't** type a hex colour or an arbitrary Tailwind colour in a component.
- **Don't** set screen text below 11px.
