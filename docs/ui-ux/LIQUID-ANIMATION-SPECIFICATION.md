# Liquid motion specification (PROPOSED)
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


## Reference observed (5.3 s video; timings estimated from sampled frames)
Split card: blue wave panel with glossy spheres and a welcome message beside a white form. On switching, content fades out, the blue shape sweeps across the card with an organic curved edge, panels swap sides, new content fades in (about 1.2 s). We borrow the idea, not the art, copy or branding.

## Tokens
Durations: instant 100, fast 160, base 240, slow 400, hero 800 ms. Easing: standard cubic-bezier(.2,0,0,1); enter (0,0,0,1); exit (.3,0,1,1); liquid (.65,0,.2,1).

| Interaction | Behaviour | Time | Reduced motion |
|---|---|---|---|
| Button hover | soft radial fill from pointer | 240 | color change |
| Button press | scale .97 and settle | 100 | none |
| Navigation | active pill glides | 240 | instant |
| Auth card switch | SVG wave sweeps, content cross-fades; input allowed as soon as visible | 800 | 160 fade |
| Modal | rise and scale from .96 | 240 in, 160 out | fade |
| Dropdown | unfold from trigger | 160 | instant |
| Sidebar | width and label fade | 240 | instant |
| Loading | skeleton; blob only on full-page entry | - | static |
| Progress | fill with slight wave | 400 | plain fill |
| Toast | slide and settle | 240 | fade |
| Validation | message fades in, no shaking | 160 | instant |
| Page transition | content fade and 8 px rise | 160 | none |
| Dashboard card | lift 2 px | 160 | border change |

Rules: animate transform and opacity (path morph only on auth); no looping motion in work screens; honour prefers-reduced-motion; focus never hidden or moved by animation; spheres are decorative and hidden from assistive tech. Budget: auth screen motion code and assets under 30 KB compressed; target 60 fps on mid-range phones (to be measured).
