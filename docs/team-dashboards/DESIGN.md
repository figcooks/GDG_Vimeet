# GDG ViMEET · Team dashboards

This is the design brief for authenticated departmental workspaces. Implement only Technical in v1.1. The public website, public navigation, sign-in pages and Admin keep their existing design. Never install this document at the repository root.

## Design direction

Make the next decision easy. The member needs to know what to accept, finish or revise. The Head and Co-Head need to spot reviews, declined assignments and approaching deadlines. Use the same navigation and task details for all three. Change available actions and ordering with permissions.

Use the [IBM design analysis from getdesign.md](https://getdesign.md/ibm/design-md) for its orderly grid, type hierarchy and restrained use of elevation. This is an independent GDG adaptation. The downloaded reference describes a marketing site. Omit its promotional layouts, banners, large display typography, footer, logos and brand-specific directives. This brief overrides that reference.

## Shared palette

Use these values as local semantic tokens beneath the departmental layout. The status pairs include the foreground first. Reserve strong blue for actions and selection. Use a text label or an icon paired with text for each status. This is a proposed UI palette, not an official brand specification.

| Token | Value | Use |
|---|---|---|
| canvas | #F7F9FC | Workspace background |
| surface | #FFFFFF | Work area, forms and dialogs |
| text | #1B2430 | Titles, table values and body copy |
| secondary | #526173 | Metadata, inactive navigation and dates |
| divider | #DDE3EC | Decorative separators only |
| control-border | #758296 | Control outlines where needed for recognition |
| action | #0B57D0 | Main action with white text, links on white, focus indicator |
| action-hover | #0842A0 | Hover or pressed action with white text |
| selected | #0842A0 on #E8F0FE | Current navigation item or in-progress work |
| success | #146C43 on #E6F4EA | Approved or completed |
| attention | #805000 on #FEF3CD | Review due or revision requested |
| danger | #B3261E on #FCE8E6 | Overdue, failed test or destructive warning |
| neutral | #465465 on #EEF2F6 | Draft, assigned or archived |

Keep the same meanings across teams. Do not assign a different primary color to each department. The existing authorized GDG mark can retain its original colors. Avoid repeated rainbow accents, gradient fills and decorative status pills. A due date can read “Overdue by 2 days” directly.

## Layout and type

- Use a light, flat workspace. Set spacing on a 4 px grid, generally 8 px within groups, 16 px between related controls and 24 px between sections. Use 4–8 px radii. Reserve shadows for floating layers.
- Prefer a locally available IBM Plex Sans, or use the existing readable sans with a system fallback. Do not add a remote font requirement. Use a 24/32 px page title at 600, 18/24 px section titles at 600, 14/20 px table content and 16/24 px form text. Use tabular numerals for deadlines and counts where useful.
- On wide desktop use a roughly 224 px sidebar, a compact page header and a main work list. Use a secondary column for deadlines or activity only if the work list remains legible. Keep primary task names prominent. Use separators in a single list instead of a card for every task.
- At tablet widths, collapse navigation into a drawer and stack secondary content. On phones, keep task name, status, due date and next action visible. Put details on a separate screen or a full-width panel. Preserve filters and scroll position on return. No page-level horizontal overflow.
- Use one consistent icon family with text labels for unfamiliar actions. Show a single dominant action per decision area. Keep secondary actions low emphasis. Use a menu for infrequent operations.

## Technical screens

**Overview.** Start with the member's “Needs your response” or the lead's “Needs review” queue. Show at least the first actionable row on initial load when data exists. Show upcoming deadlines beneath or beside it. Compact counts act as filters. Place recent activity below the work. Avoid a greeting hero, decorative charts or a wall of identical metric cards.

**My tasks.** Offer search, status, deadline and project filters with a clear reset. Desktop columns are task, project, owner when useful, due date, status and next action. A concise task name such as “Check workshop registration on mobile” should lead the row. Avoid icon-only actions with ambiguous meanings.

**Task details.** Show the brief, acceptance criteria, owner, due date and evidence. Keep the current version and next action above older history. Clearly distinguish “Open PR on GitHub” from “Approve deliverable”. Show a reason when approval is unavailable. On a failed save preserve the user's input.

**Review.** Place evidence beside acceptance criteria where space allows. Show the submitted version, test result, feedback and reviewer. “Request changes” requires a comment. Each new submission requires a fresh decision. Never imply a linked pull request has been merged or reviewed automatically.

**Empty screens.** Tell users what to do next. A member with no work sees “No assignments due this week”. A lead with an empty projects list can create a project. Never supply fabricated production data.

## Implementation boundaries and checks

Scope CSS to the private departmental shell, including typography, reset rules, portal containers, dialogs, toasts, dropdowns and focus treatments. Prefer CSS modules or a dedicated wrapper such as [data-team-workspace]. Avoid global selectors, shared theme overrides and changes to public assets. Ensure overlays inherit scoped tokens, even if the component library normally portals to the document body.

Check actual rendered foregrounds and backgrounds for at least 4.5:1 normal text contrast and 3:1 essential control contrast. Use a visible 2 px focus outline with separation from the control, keyboard support, associated labels, accessible validation and 44 px touch targets where practical. Honor reduced motion. Verify populated, empty, loading, error, access-denied and stale-data states.

Compare public routes and Admin before and after work. A dashboard style affecting either is a regression. Check 390×844, 768×1024, 1440×900 and 1920×1080. Test keyboard navigation and 200% zoom. Confirm the primary workflow is usable without a mouse.
