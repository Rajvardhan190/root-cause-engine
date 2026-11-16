# Design: Root Cause Engine

The locked system. Every page and app screen reads this first and they all share it. Change it on purpose; the file is the rule.

## System
- Genre: atmospheric
- Shape of the first page: Split (the claim on the left, the investigation typed as a shell session on the right); app screens use the app-screen layout inside the two-row top bar
- Theme: Terminal (a tool made by people who live in a shell)
- Axes: dark/mono/chromatic-cyan · posture: committed
- Colours: the project's original palette (near-black, electric cyan, neon purple, data green), kept by the owner's choice over the theme's phosphor green

## Tokens
`root-cause-engine/src/tokens.css` is the source of truth. The roles:
```css
:root {
  --color-paper: #050505;  --color-paper-2: #0a0a0a;  --color-paper-3: #141414;
  --color-ink: #e5e2e1;  --color-ink-2: #b9cacb;  --color-muted: #8a9a9b;  --color-rule: #1f1f1f;  --color-rule-2: #333333;
  --color-accent: #00f0ff;  --color-accent-ink: #000000;  --color-accent-wash: #04191b;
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
- Primary: a square block of the cyan with black ink · 44 to 52px tall on public pages, 32 to 40px in the app
- Secondary: a 1px pale-ink border, no fill · same height
- Links: dotted underline in ink-2, the cyan on hover. A selected row or tab takes the cyan wash.

## Motion
- Character: stepped. State switches in one step; a session may type itself once; a caret blinks five times and holds. Under reduced motion everything ends at once.

## Variants
- **App status.** A monitoring tool must tell healthy, warning and critical apart at a glance, so status marks (dots, chips, rails, chart lines) use the original status colours: green for healthy, purple for warning, red for critical. They appear on status only, never as decoration, and never on public pages outside the product preview.

## Fonts
Bundled through npm (`@fontsource-variable/martian-mono`, width and weight axes), imported in `src/main.tsx`. No web font requests to third parties.

## Exports
`tokens.css` in this project, mapped into Tailwind v4's `@theme` in `src/index.css`.
