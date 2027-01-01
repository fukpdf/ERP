# Design system "Tidal" (working name, PROPOSED)
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


Principles: data first; liquid moments at entry and feedback, calm in work screens; one source for tokens; accessible by default.

## Tokens
| Token | Light | Dark |
|---|---|---|
| --color-bg | #F4F7FC | #0B1220 |
| --color-surface | #FFFFFF | #131C2E |
| --color-text | #101828 | #E8EEF8 |
| --color-muted | #526079 | #9DAAC2 |
| --color-primary | #1E57C8 | #6C9BFF |
| --color-accent | #0E8F8A | #3CC7C0 |
| --color-danger | #B42318 | #FF8A80 |
| --gradient-brand | 135deg #123C96 to #2F7BE8 | same |

Check contrast (WCAG 2.2 AA) when built. Type: Inter or system stack, tabular numbers; 12/14/16/20/24/32. Spacing: 4,8,12,16,24,32,48. Radii: 8 controls, 14 cards, 24 hero. Shadows: 1 resting, 2 raised, 3 overlay. Backgrounds: gradient and glass only on auth, onboarding and empty states; solid surfaces for data.

## Hierarchy
Tokens, primitives (button, input, select, checkbox), composites (form, table, card, modal, dropdown, toast), shells (sidebar, top bar, page), module screens.
- Buttons: primary, secondary, quiet, danger; loading and disabled states.
- Inputs: text, number, money, date, search, select; label always visible; error text linked.
- Navigation: collapsible sidebar, breadcrumbs, command search; bottom bar or drawer on phones.
- Tables: sticky header, density switch, right-aligned numbers, no glass or motion.
- Cards, modals (focus trap), dropdowns, notifications (polite live region, errors persist).

## Inventory and reuse
erp-development has no UI. Reuse candidate: Sisoft apps/web workflow designer (restyle with tokens). main's erp-preview holds generated components and a placeholder page: not adopted. Proposed stack: React with Vite, CSS and Web Animations API; headless accessible primitives if needed. No animation framework unless a spike shows need.
