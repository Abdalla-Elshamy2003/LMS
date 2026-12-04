---
version: 1
slug: "frontend-src-pages-home-jsx"
primary_target: "frontend/src/pages/Home.jsx"
related_targets: ["frontend/src/pages/Features.jsx","frontend/src/pages/About.jsx","frontend/src/pages/Login.jsx"]
---

# Home page (`/`)

Scope: the public home page of دروس. Visitor mode: Persuade.

Audience and job: an Egyptian student (or their parent) on a phone deciding whether to join, and a teacher deciding whether to run their courses here. Action: start (register) or find their teacher. Proof on hand: the real feature set, the live teacher and package lists from the API, the demo lesson videos. No testimonials or usage numbers exist; none may be invented. Copy may be tightened, never extended with new claims.

Memorable moment: the keyword of the headline gets circled by a marker stroke that draws itself once.

## Direction contract

THESIS: The whole site is the teacher's whiteboard at the center, written in the logo's four marker inks. It refuses the category arrangement of a gradient hero beside a phone mock-up over a row of equal feature cards.

OWN-WORLD: Glossy white board ground with faint erased-marker ghosts and an aluminium edge; inks only from the logo: blue #0A6CFF, mint #12D6C5, violet #8B5CF6, gold #FBBF24, navy #0B1F4D for text. Rounded tubular type (Baloo Bhaijaan 2) echoing the logotype; a marker hand (Playpen Sans Arabic) for a few short notes. Components: paper cards pinned by round magnets, dashed ghost cells for empty slots, solid marker-blue pill buttons, hand-drawn SVG strokes (circle, underline, arrow) with round caps.

STORY: The visitor understands that lessons, exams, attendance and parent follow-up live on one board; believes it because the board shows today's real kinds of items and the people joined by drawn lines; then starts or opens their teacher's page.

FIRST VIEWPORT: Full-width board. Right (RTL start): headline «مدرسينك وكورساتك في مكان واحد» at about 96px desktop with «مكان واحد» circled in mint; subline under it; primary pill «استكشف المدرسين» (to the teacher list, the job visitors came to do) and quiet «عايز مساحة كمستر» directly below; «ابدأ دلوقتي» and «دخول» stay in the nav. These are the page's original two actions, kept under the copy rule. Left: today's lessons as four pinned paper cards, slightly rotated, with ghost cells for free slots. One diagonal marker arrow runs from the headline to the primary action. Nav sits on the board as plain links.

Signature interaction: marker strokes draw once, in writing order, when their block enters view; pinned cards lift off their magnet on hover or focus. Motion grammar: strokes draw (stroke-dashoffset, 600 to 900ms, ease-out), cards settle with a small rotation, nothing loops; reduced motion shows finished strokes.

FORM: the whiteboard, position 7 of 7 on the ordered list; seed:05644e515e474c6f.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Unresolved: Koda image budget (30 credits on the account) limits how many generated images ship in the first pass.
