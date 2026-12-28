---
description: Snowbrawl unified visual design system, 60fps mobile performance, visual QA, and Cloud Run deployment guardrails.
---
# Snowbrawl — Project Rules

## 1. Single Cohesive Design System (Zero "Cheap App" Chrome)
- Every screen in Snowbrawl (Title, Battle HUD, Campaign War Map, Pause, Santa's Workshop, Arena & Duels, Victory/Defeat) must share **one unified, bespoke game art direction** chosen by the user.
- **Forbidden generic web/iOS utility patterns:**
  - Never use generic iOS system blue (`#0a84ff`, `#259bff`, `#3b82f6`) for primary buttons or active pills.
  - Never use Apple Dynamic Island lozenges, generic `rounded-[26px]` dark SaaS settings modals, stock padlock circles over map art, or stacked multi-row SaaS footer bars.
- **Full-Bleed World Maps:** The painted North Pole map must display full-bleed with a compact floating stage brief (75%+ unobstructed art) and custom cartographic landmarks/trails. Keep Pause controls cleanly separated from the War Map.
- **No Duplicate Controls:** Never repeat the same selector or action in two places (e.g., no duplicate zoom steppers, no duplicate bottom card strip inside the interactive Workshop diorama).
- **Major Visual Changes:** Before overhauling Snowbrawl's UI aesthetic, present interactive visual candidates (Desktop + Mobile) for the user to pick from first.

## 2. 60fps Mobile Performance & Figure-Ground Readability
- **Zero live `backdrop-filter: blur()`** over the active 60fps `<canvas>` HUD; reserve blur strictly for paused overlays (or pre-shaded matte surfaces).
- Cap touch DPR (`<= 1.75`) from frame 0, keep `touch-action: none` on `#gameCanvas`, throttle HUD DOM sync (~15Hz), and avoid introducing runtime CDN CSS overhead in new UI components.
- Ensure every interactive battlefield object (mines, beacons, units, bases) has strong figure-ground separation on bright snow (grounded dark pedestals/shadows + crisp silhouette outlines).
- Before declaring UI/visual changes complete, verify live screenshots on **Desktop (`1280×800`)** and **Mobile (`390×844`)** with zero uncaught console errors and zero label truncation.

## 3. Cloud Run & Repo Hygiene
- Live production service: `snowbrawl` (`https://snowbrawl.cloud.run`, region `us-west2`, project `intricate-respect-d3zd3`).
- Always pass `--billing-project="intricate-respect-d3zd3"` on `gcloud` calls, keep `node_modules` pruned well below 250 MiB, never fall back to `localStorage` for cloud-backed saves, and never expose infrastructure/stack names in user-facing UI.
