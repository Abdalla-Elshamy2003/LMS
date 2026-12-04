# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary (confirmed): Egyptian school students, mostly on phones, and their parents. Students follow their teachers' courses, watch protected lesson video, sit exams, hand in homework and track attendance. Parents follow their children's progress and fees.

Secondary: teachers and their assistants, who run courses, exams, homework, attendance and their own public page; platform admins, branch admins, academic managers and accountants; tutoring centers (السناتر) that run a front desk with card scanning, attendance, accounts and books.

When needs conflict, students and parents win; staff screens stay efficient but live in the same system.

## Product Purpose

دروس is an Arabic, right-to-left learning management platform that gathers a student's teachers and courses in one place: protected video, exams, QR attendance, homework, payments and parent follow-up. Success is a student who always knows what to do next, a parent who can see progress without asking, and a teacher or center that runs its day from one screen.

## Positioning

One platform for the whole Egyptian private-tutoring loop: the teacher's online courses, the center's physical desk (cards, gate, attendance, books) and the parent's view all share the same student record.

## Operating Context

- Arabic UI, RTL, Egyptian colloquial wording in product copy; codes, phone numbers and money appear as LTR runs inside RTL text.
- Roles: SUPER_ADMIN, BRANCH_ADMIN, ACADEMIC_MANAGER, ACCOUNTANT, TEACHER, ASSISTANT, CONTENT_MANAGER, SUPPORT, CENTER_ADMIN, PARENT, STUDENT. Navigation is role-aware; the server stays the authority on permissions.
- Multi-tenant: a teacher's or center's space carries its own name inside the app shell.
- Printed and scanned artefacts are part of daily use: student cards with QR, attendance QR, invoices, certificates.
- Public site: home, features, about, contact, blog, success stories, teacher profiles, package (bundle) landings and checkout, legal pages, certificate and student-card verification.

## Capabilities and Constraints

- Stack: React 18, Vite, Tailwind CSS 3, Framer Motion, Recharts, lucide-react, three.js (existing hero scene); Spring Boot API under `/api`.
- Every existing route, role rule, API contract and feature must keep working; the redesign changes presentation and front-end structure only.
- Copy: wording may be tightened and clarified; no fact, feature or claim may be added or changed (confirmed).
- New landing and showcase surfaces are built code-first (confirmed).
- A first-login guided tour per role is required (admin, teacher, student, parent, center and the other roles).
- SEO and fast load times are requirements for public pages; the dashboard must stay fast.

## Brand Commitments

- The public brand is دروس / droos (confirmed). "Manarah" survives only as an internal code name in the repository.
- The existing logo files in `frontend/public/brand/` are kept unchanged; fonts, colour and imagery align to that logo.
- Arabic wordmark «دروس.» with its accent dot, and the Latin "droos" logotype used for signatures.

## Evidence on Hand

- Logo and marks: `frontend/public/brand/`.
- Demo lesson videos and posters: `frontend/public/videos/`.
- Seeded demo data from the API (courses, teachers, students) for local runs.
- No verified customer testimonials, usage numbers, press or awards are on hand; future work must not fabricate them.
- Generated imagery comes from the Koda MCP and is illustrative, never presented as photos of real customers.

## Product Principles

1. The next step is always obvious: every screen leads with what this person should do now.
2. Phone first for students and parents; laptop density for staff, in the same language.
3. Honest data: missing is not zero, and nothing is shown as done before the server says so.
4. One record, many views: student, parent, teacher and center see the same truth.
5. Guidance over manuals: the product teaches itself at first use and then stays out of the way.

## Accessibility & Inclusion

Target WCAG 2.2 AA: readable contrast, visible focus, full keyboard use, touch targets around 44px, and respect for reduced-motion preferences. Arabic RTL is the default direction everywhere.
