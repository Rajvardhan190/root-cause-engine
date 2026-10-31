# System Failure Root-Cause Engine

Frontend foundation for an engineering observability and incident
investigation platform.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · React Router v7 · Lucide React

## Getting started

```bash
npm install
npm run dev
```

Then open the printed local URL (typically http://localhost:5173).

Other scripts:

```bash
npm run build     # type-check + production build
npm run preview   # preview the production build locally
npm run lint      # oxlint
```

## Structure

```
src/
  components/
    ui/        Design-system primitives: Button, Panel, StatusBadge, StatusDot
    layout/    App chrome: Sidebar, Topbar, PagePlaceholder
  layouts/     AppLayout — the route shell (sidebar + topbar + outlet)
  pages/       One placeholder component per route
  routes/      Router config (router.tsx) + nav config (navigation.ts)
  hooks/       (empty — reserved for shared hooks)
  services/    (empty — reserved for API/data-fetching layer)
  data/        (empty — reserved for mock/fixture data)
  types/       Shared TypeScript types (status.ts)
  utils/       cn() class-merge helper
```

## Design system

Tokens are defined once in `src/index.css` via Tailwind v4's `@theme` block —
color, type, radius, and layout constants all live there. See that file for
the full palette and rationale.

No dashboard, page content, or mock data has been built yet — this is the
foundation only.
