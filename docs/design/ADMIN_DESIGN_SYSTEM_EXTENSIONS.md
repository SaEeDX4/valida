# Admin console — design-system extensions

The Recruitment Admin (`frontend/src/admin/`) is a consumer of the shared
design system, not a second system. This record states what the admin takes
from the shared kit and which pieces legitimately remain admin-only
extensions of it, so a future change extends the right layer. It records
the state after the Proposal 2 convergence (admin/design-system review,
2026-12); where this document and the running code disagree, the code wins
and this record should be corrected.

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
