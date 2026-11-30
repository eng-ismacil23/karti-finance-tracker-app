# Design audit — references for Karti

Two references were supplied (smart-home app + widget card sheet). They share one system, so both drive the style; Karti's brand kit (lime #B6F23A, ink #0D1117, Space Grotesk + Inter) replaces estimated colors.

## Identified style
**Soft Monochrome Bento ~70% + Neumorphic-light Dial ~20% + Pill Controls ~10%**

## Visual evidence
- Radius: cards ~24–28px, inner tiles ~16px, buttons and segmented controls fully pill. Phone shells ~40px.
- Canvas: near-white gray (#F3F4F6 estimated) with pure white cards. No borders, depth from tonal difference plus one soft shadow under the dial.
- Accent: none; pure black used for every active state (segmented toggle, "Book/Shop/Call" pills, progress fill, active tab icon, FAB square).
- Grid: single column, stacked white modules; 2-up tiles for toggles (Spotlights/TV); text tabs with short underline (Living Room / Kitchen).
- Navigation: bottom bar with 3 icon-only items, active icon solid black.
- Data viz: tick-mark dial, vertical stick bars (weather), black pill progress with a white notch handle.
- Type: light geometric sans, big numerals (21°, 25°, $50.00) with small gray labels.

## Mood / comparables
Calm, quiet, tactile, precise, premium. Comparables: Nothing OS, Apple Home, Teenage Engineering, Cash App (light), Wise.

## Contrast (WCAG)
| Pair | Ratio | Result |
|---|---|---|
| ink #0D1117 on canvas #F3F4F6 | 17.2 | pass |
| ink on white | 18.9 | pass |
| secondary #586170 on white / canvas / tinted | 6.3 / 5.7 / 5.3 | pass |
| expense #C62828 on white | 5.6 | pass |
| saving #1D4ED8 on white | 6.7 | pass |
| ink on lime #B6F23A | 14.2 | pass |
| white on ink | 18.9 | pass |
| muted #9AA6B8 on ink | 7.7 | pass |
| lime on white | 1.3 | **fail → lime is never used as text or icon on light surfaces; only as a fill with ink content** |
| muted gray #8A93A1 on white | 3.1 | inactive tab icons only (non-text, ≥3:1) |

## Component inventory
Segmented pill toggle · underline text tabs · ink pill button · soft pill button · lime action pill · icon-only tab bar with active label pill · hero ink balance card · stat tile (white / lime) · stick bar chart · pill progress with notch · linear thin progress · tick dial with center number · transaction row · user card · audit card with before/after panel · field (label-over-value) · bottom sheet with handle · avatar initials · role badge.

## Not determinable from the images
Exact fonts (replaced by brand fonts), exact hex values, motion/timing, dark-mode behaviour.
