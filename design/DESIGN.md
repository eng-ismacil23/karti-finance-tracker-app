---
name: "Karti - Soft Monochrome Bento Design System"
description: "Reverse-engineered from two light, black-pill smart-home/widget references; brand tokens from the Karti kit"
version: "1.0.0"
tokens:
  colors:
    primary: "#0D1117"          # brand ink (all primary actions and active states)
    primary-hover: "#232A34"
    on-primary: "#FFFFFF"
    accent: "#B6F23A"           # brand lime (fills only, content on it is ink)
    accent-press: "#A3DD2B"
    on-accent: "#0D1117"
    background: "#F3F4F6"
    surface-card: "#FFFFFF"
    surface-subtle: "#EAECF0"
    surface-dark: "#0D1117"
    text-primary: "#0D1117"
    text-secondary: "#586170"
    text-on-dark-muted: "#9AA6B8"
    border-subtle: "#E3E6EB"
    track: "#D5D9DF"
    income: "#0D1117"           # shown with + sign and down-left arrow on ink/lime chip
    expense: "#C62828"
    saving: "#1D4ED8"
  typography:
    font-display: "'Space Grotesk', sans-serif"   # brand
    font-sans: "'Inter', system-ui, sans-serif"   # brand
    scale:
      hero-number: { size: "36-56px", weight: 700, font: display, numerals: tabular }
      title: { size: "26px", weight: 700, font: display }
      heading: { size: "18px", weight: 700, font: display }
      body: { size: "15px", weight: 500 }
      label: { size: "13px", weight: 500 }
      caption: { size: "12px", weight: 500, min: "11px" }
  spacing: { xs: 4px, sm: 8px, md: 12px, lg: 16px, xl: 20px, 2xl: 24px, 3xl: 32px }
  radius: { inset: 12px, tile: 20px, card: 24px, hero: 28px, sheet: 32px, pill: 9999px }
  depth: "tonal-no-shadow (one soft shadow only under the savings dial)"
---

# 1. Visual Philosophy & Identity
Quiet, tactile finance. White cards float on a pale gray canvas; **ink black** is the only "on" color. **Lime** appears once or twice per screen as the single energetic moment (Add button, Savings tile, progress fill, plus action, avatar on Profile). Big numbers do the talking, labels stay small and gray.

# 2. Color System & Contrast Rules
- Canvas `#F3F4F6`, cards `#FFFFFF`, inset/inactive `#EAECF0`.
- Active = ink fill + white content. Lime = fill only, content on lime is always ink (14.2:1).
- Never put lime text/icons on white or canvas (1.3:1).
- Text secondary `#586170` is the lightest allowed text on light surfaces (>= 5.3:1).
- Expense red `#C62828`, saving blue `#1D4ED8` are used for text/icons on white only.

# 3. Typography & Spacing Rhythm
4/8px modular. Space Grotesk for numbers, titles and wordmark; Inter for body and labels. Money uses tabular numerals. Section gap 16px, card padding 16–20px, screen side padding 20px.

# 4. Component Rules & Nested Radius
inner radius = outer radius − padding.
| Level | Radius | Padding | Inner radius |
|---|---|---|---|
| Hero card (balance, summary, form card) | 28 | 20 | 8–12 |
| Card / tile / list row | 24 / 20 | 16 / 12 | 8–12 |
| Bottom sheet | 32 top | 20 | 12–16 fields |
| Pills (buttons, tabs, chips, progress) | 9999 | — | — |
Buttons 56px (primary), 44px minimum elsewhere. Segmented control: white track, ink active pill, 48px items.

# 5. Navigation, Charts, Forms, States
- Tab bar: white, rounded top 28; active item = ink pill with icon + label, others icon-only gray. Dashboard · Kaydka · Admin (admin only) · Profile.
- Text tabs with 16px×3px underline for periods and admin sections.
- Progress: pill track with ink/lime fill and a notch handle; thin 10px bar for goal lists; tick dial (49 ticks, 240°) for goal detail.
- Fields: label above value inside a rounded 16px well; error = red text under field.
- States: hover tint, active scale .98, focus-visible 2px ink outline, disabled 30–40% opacity.

# 6. Shadow Policy
Tonal depth only. The single exception is the soft shadow beneath the dial's center disc.

# Do / Don't
Do: one lime moment per screen, big numerals, short Somali labels (2 words max on buttons/tabs). Don't: lime text on light, borders on cards, emoji, extra accent colors.
