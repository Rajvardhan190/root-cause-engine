# Design: Root Cause Engine

The locked system. Every page and app screen reads this first and they all share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page: Stage (the product shown working); app screens use the app-screen layout inside the sidebar shell
- Theme: Console (an instrument kept by careful people)
- Axes: dark/grotesk-sans/chromatic-amber · posture: restrained

## Tokens
`root-cause-engine/src/tokens.css` is the source of truth. The roles:
```css
:root {
  --color-paper: oklch(17% 0.008 250);  --color-paper-2: oklch(21% 0.009 250);  --color-paper-3: oklch(13.5% 0.007 250);
  --color-ink: oklch(95% 0.005 250);  --color-ink-2: oklch(83% 0.008 250);  --color-muted: oklch(71% 0.01 250);  --color-rule: oklch(31% 0.01 250);
  --color-accent: oklch(82% 0.15 80);  --color-accent-ink: oklch(18% 0.04 75);  --color-focus: oklch(82% 0.15 80);
  --color-cool: oklch(77% 0.12 245);  --color-ok: oklch(76% 0.15 150);  --color-bad: oklch(70% 0.17 25);
  --font-display: "Host Grotesk Variable", ui-sans-serif, system-ui, sans-serif;  --font-body: var(--font-display);  --font-outlier: "Atkinson Hyperlegible Mono", ui-monospace, monospace;
  --radius-card: 10px;  --radius-pill: 6px;  --rule-hair: 1px;  --shadow-card: none;
}
```
The spacing scale, the type scale, the easings and the durations are the scaffold's and live in `tokens.css`.
The app's older token names in `src/index.css` (`--color-bg-*`, `--color-text-*`, `--color-accent*`, `--color-secondary*`, the status colours) are mapped onto these values, so components keep their class names.

## Meanings
- Amber is a person: the one primary action, the current step, a deviation (a warning).
- Cool blue is an instrument: a reading, a trace, a correlation, a link to data.
- Green and red are status only (healthy, critical). No other signal colour.
- Mono (Atkinson Hyperlegible Mono) is only for what an instrument wrote: ids, timestamps, readings with units, log lines. Never a label, heading or button.
- Labels, table heads and chips: Host Grotesk 500, sentence case, never tracked capitals.

## Surfaces
- Hairline panels: 1px rule, panel step inside, 10px radius. Panels that sit together are one surface divided by 1px seams (`.panels`).
- Three steps: ground, panel, the deepest step for code and logs. No shadow, glow, blur or texture.

## Controls
- Primary: amber fill with accent-ink text · 6px radius · 44px tall at least
- Secondary: 1px rule-2 outline on the panel step · same radius and height
- Inputs: deepest step inside a 1px rule at 6px; focus is a 2px amber ring

## Motion
- Character: still. A value changes when its source does (220ms, ease-out); a chart may draw once. No reveals, parallax or hover lift. Under reduced motion everything ends at once.

## Fonts
Bundled through npm (`@fontsource-variable/host-grotesk`, `@fontsource/atkinson-hyperlegible-mono`), imported in `src/main.tsx`. No web font requests to third parties.

## Exports
`tokens.css` in this project, mapped into Tailwind v4's `@theme` in `src/index.css`.
