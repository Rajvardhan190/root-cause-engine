# Design: Root Cause Engine

The locked system. Every page and app screen reads this first and they all share it. Change it on purpose; the file is the rule.

## System
- Genre: atmospheric
- Shape of the first page: Split (the claim on the left, the investigation typed as a shell session on the right); app screens use the app-screen layout inside the sidebar shell
- Theme: Terminal (a tool made by people who live in a shell)
- Axes: dark/mono/chromatic-green · posture: committed

## Tokens
`root-cause-engine/src/tokens.css` is the source of truth. The roles:
```css
:root {
  --color-paper: oklch(12.5% 0.012 150);  --color-paper-2: oklch(16% 0.016 150);  --color-paper-3: oklch(20.5% 0.022 150);
  --color-ink: oklch(94% 0.03 140);  --color-ink-2: oklch(82% 0.05 142);  --color-muted: oklch(64% 0.06 145);  --color-rule: oklch(27% 0.028 148);
  --color-accent: oklch(87% 0.2 142);  --color-accent-ink: oklch(14% 0.02 150);  --color-accent-wash: oklch(23% 0.06 145);
  --font-display: "Martian Mono Variable", ui-monospace, monospace;  --font-body: var(--font-display);
  --radius-card: 0;  --radius-pill: 0;  --rule-hair: 1px;  --shadow-card: none;
  --stretch-display: 112.5%;  --stretch-body: 87.5%;
}
```
The spacing scale, the type scale, the easings and the durations are the scaffold's and live in `tokens.css`.
The app's older token names in `src/index.css` (`--color-bg-*`, `--color-text-*`, `--color-accent*`, `--color-secondary*`, the status colours) are mapped onto these values, so components keep their class names.

## Type
- Every glyph is Martian Mono. Headings at 500, set wide (`--stretch-display`); body at 400, set narrow (`--stretch-body`).
- Labels and meta a step smaller in muted ink, sentence case, never tracked capitals.
- `$` marks a real command only (`.prompt`).

## Surfaces
- One hue, a ramp of lightness: the ground, the session well (`.well`), hover and selection.
- Square everywhere: 1px rules, no radius, no shadow, glow, blur, scanline or title-bar dots.
- Comparisons read as a diff (`.diff-add`, `.diff-del`); figures read as a tool's output, wide and light, each with a `# comment` beneath.

## Controls
- Primary: a square block of the phosphor green with dark ink · 44 to 52px tall on public pages, 32 to 40px in the app
- Secondary: a 1px pale-ink border, no fill · same height
- Links: dotted underline in ink-2, the green on hover. A selected row or tab takes the green wash.

## Motion
- Character: stepped. State switches in one step; a session may type itself once; a caret blinks five times and holds. Under reduced motion everything ends at once.

## Variants
- **App status.** A monitoring tool must tell healthy, warning and critical apart at a glance, so status marks (dots, chips, rails, chart lines) keep a dim amber for warning and a dim red for critical, both pulled toward the green cast. They appear on status only, never as decoration, and never on public pages outside the product preview.

## Fonts
Bundled through npm (`@fontsource-variable/martian-mono`, width and weight axes), imported in `src/main.tsx`. No web font requests to third parties.

## Exports
`tokens.css` in this project, mapped into Tailwind v4's `@theme` in `src/index.css`.
