# Admin console — design-system extensions

The Recruitment Admin (`frontend/src/admin/`) is a consumer of the shared
design system, not a second system. This record states what the admin takes
from the shared kit and which pieces legitimately remain admin-only
extensions of it, so a future change extends the right layer. It records
the state after the Proposal 2 convergence (admin/design-system review,
2026-12), plus the Job editor guidance added by Proposal 3; where this
document and the running code disagree, the code wins and this record
should be corrected.

## What the admin consumes from the shared kit

| Shared piece | Where | Admin use |
| --- | --- | --- |
| Design tokens | `frontend/src/styles/tokens.css` | All admin colour, spacing, radius, type and motion values; semantic tokens only. |
| `color-scheme: dark` | `frontend/src/styles/base.css` | Native select/date/scrollbar chrome matches the dark theme (A-09). |
| SkipLink | `components/layout/SkipLink` | Rendered by the admin shell, targeting `#main-content`. |
| RouteChangeHandler | `routes/RouteChangeHandler.jsx` | Mounted above the admin routes; lands focus on `#main-content` on navigation (A-01). |
| Button, Field, TextInput, TextArea, Select | `components/ui/` | Every admin form control, including all dropdowns (the admin's private `.select` styles were retired). |
| Alert | `components/ui/Alert` | Notices and the admin `ErrorAlert` adapter. |
| LoadingSkeleton | `components/ui/LoadingSkeleton` | Rendered by the admin `Loading` adapter in `admin/components.jsx` (A-02). |
| EmptyState | `components/ui/EmptyState` | Applications and Jobs lists, Notes and Communications panels, Overview by-status panel (A-03). |

## Shared-kit additions from the public site

Recorded here under rule 3, in the change that introduces them. These
pieces were added for the public Products pages (Proposal 4, roadmap item
B1, 2026-12); the admin does not consume them yet, and this record is what
a future admin change reads before reaching for its own copy.

| Addition | Where | Why it is shared, and why nothing existing fit |
| --- | --- | --- |
| `StatusChip` | `components/ui/StatusChip` | A product's lifecycle state (Live / In development / Retired) is labelled on two public surfaces from the first day — the Products index and the product detail hero — so under rule 2 it is a shared primitive, not a page-level copy. It is built on the semantic tone pairs `tokens.css` reserves for status, with metrics mirroring the admin badge recipe. The admin badges above stay admin-only: they name recruitment workflow states, and the public site never imports admin components. |
| `Button` `external` prop | `components/ui/Button` | A product's primary action leaves the site (to the product's own home) at primary-button weight. `TextLink` already carried the correct external semantics (new tab, `rel="noopener noreferrer"`, announced to assistive tech) but only at link weight, and `Button`'s `href` hatch had no external handling. The prop mirrors `TextLink`'s semantics exactly in the one shared place, rather than every product page hand-rolling anchor props. |

## Admin-only extensions

These pieces have no public-site counterpart — the public site has no data
tables, operator shell or account-security flows — so they remain in
`admin/admin.module.css` and `admin/components.jsx`, built entirely from
the same semantic tokens:

| Extension | Pieces | Why it stays admin-only |
| --- | --- | --- |
| Operator shell | `.shell`, `.sidebar`, `.nav`, `.account`, `.main` | Data-dense signed-in chrome with permission-filtered navigation; the public header/footer solve a different problem. |
| Page header | `PageHeader` (`admin/components.jsx`) | Compact eyebrow/title/lead/actions header for operator pages; public pages use the Section primitives. |
| Panels and stats | `.panel`, `.stats`, `.stat`, `.grid2` | Containers for queue and overview content. |
| Tables | `.tableWrap`, `.table`, `.rowLink` | Operator data grids (Jobs, Applications, Team, Audit); no public table exists. |
| Badges | `.badge` tones + `Badge`, `ApplicationStatusBadge`, `JobStatusBadge`, `ScanBadge` | The compact status vocabulary of the recruitment workflow. |
| Dialogs | `.dialog`, `Dialog`, `ConfirmDialog`, step-up dialog (`useStepUp`) | Native `<dialog>` confirmations for high-risk admin actions, including step-up re-authentication. |
| Pagination | `.pagination`, `Pagination` | Previous/Next paging for admin lists. |
| Timeline and facts | `.timeline`, `.timelineItem`, `.timelineMeta`, `.facts` | Status history, notes, audit and session lists; definition lists on detail pages. |
| Auth screens | `.authScreen`, `.authCard` | The admin sign-in/activation/MFA screens' centred card layout. |
| MFA pieces | `.qr`, `.secret`, `.codes`, `QrCode`, `RecoveryCodes` | Authenticator enrolment and recovery-code presentation; no public equivalent. |
| Job editor guidance (Proposal 3) | `.sectionNav`/`.sectionNavLink`, `.sectionToggle`, `.sectionBody`, `.saveBar`, `EditorSection`, `EditorErrorSummary`, `useUnsavedChangesGuard` (all in `admin/pages/JobPages.jsx`) | The guided structure of the one very long operator form: collapsible sections with a section nav, a sticky save bar, a linked error summary and an unsaved-changes guard. The summary ports the Apply `ValidationSummary` pattern onto the shared `Alert` rather than importing the component: that component is pinned inside the A5 applications surface (`src/pages/A5Hygiene.test.js`), so it cannot move yet — promoting it into `components/ui/` is the recorded follow-up when a second surface needs it after the A5 surface is next unlocked. The guard's link-click interception exists because the app routes with `BrowserRouter`, which has no blocking API (`useBlocker` requires a data router). |

## Rules for future admin work

1. **Tokens only.** Extensions consume semantic tokens; no raw colour,
   spacing or radius values, and no `var()` fallbacks that contradict
   `tokens.css` (the D-04 fault this convergence removed).
2. **Shared first.** If a pattern the shared kit already has is needed,
   consume it; if a pattern is needed by a second surface, promote it
   into `components/ui/` rather than growing another admin copy — the
   precedent is `Select`, promoted when the admin retired its private
   select styles (and `TextArea`, which shares `TextInput`'s stylesheet
   per Doc 03 section 117).
3. **Record new extensions here** in the same change that introduces
   them, with the reason no shared or public piece fits.
