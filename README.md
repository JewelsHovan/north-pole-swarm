# Snowbrawl (`v1.1.0`)

A single-file HTML5 Canvas 2.5D Christmas Stickman Siege strategy game featuring an Arctic Vanguard left-rail title screen, Arctic Liquid Glass battle HUD, direct 1-unit hero control, a hand-painted North Pole campaign war map, and an interactive Santa's Workshop Forge.

Command Santa's elf army across a 3-lane depth battlefield—mine Peppermint Crystals, hold the upper ridge with Snow Archers, form Nutcracker Shield Walls, pilot any unit directly in 8-way 2.5D combat, and trigger **Pop-Off Overdrive** to shatter Krampus's Obsidian Ice Citadel.

---

## Features

- **Arctic Vanguard Title Screen (`v1.1.0`):** Asymmetric left-rail cinematic launch menu on desktop & landscape tablets (leaving 65%+ of the live 2.5D skirmish completely unobstructed) with a tailored portrait iPhone layout and quick audio mute toggle.
- **2.5D Depth-Lane Battlefield:** Full 8-way movement across three tactical elevation bands—an **Upper Ridge** (`+18%` archer damage), the **Main Snow Road**, and a fast **Low Flank Trail** (`+16%` flanker/bomber speed)—with smooth camera panning and `0.64×–1.65×` zoom.
- **Direct 1-Unit Hero Control:** Tap any allied elf or press `Tab` to pilot them directly with `WASD` / virtual joystick, manual headshot aiming (`2.2×` crit on Archers), active blocking, dash-lunges, fast-mining, and class specials.
- **6 Allied Elf Classes + In-Battle Tech Forge:**
  - **Miner** (`50✦`) — Harvests Peppermint Crystals; at `6/6` miners, unlocks the in-battle **Workshop Tech Forge** (`Lv 1 → 5`) for passive income, twin roof turrets, frost-tipped arrows, and Royal Guard HP bonuses.
  - **Elf ×2** (`45✦`) — Fast dual-spawn flankers (`+35%` vs Archers).
  - **Archer** (`70✦`) — Ridge sniper (`+35%` vs Goblins, manual `2.2×` headshot crit).
  - **Guard** (`110✦`) — Nutcracker phalanx tank (`-65%` incoming arrow damage; pair for Shield Wall).
  - **Bomber** (`95✦`) — Shield & frost-shatter sapper (`+50%` vs Guards, splash blast).
  - **Yeti** (`245✦`) — Heavy siege titan (`+40%` vs Citadel, AoE cleave & knockback).
- **Spells & Pop-Off Overdrive:** Cast **Blizzard** (`F`) and **Sleigh Volley** (`G`), or unleash **Pop-Off Overdrive** (`Space` / `V`) for a high-energy frenzy buff and paratrooper elf drop squad.
- **Hand-Painted Polar Campaign Map + Endless Mode:** Battle through 5 escalating winter sieges (*Frost Outskirts*, *Candy Cane Canyon*, *Aurora Bridge*, *Krampus Citadel*, and *Silent Night? Never!*) plus an **Endless Polar Frontier**, earning Stars (`★`) for persistent Workshop upgrades.
- **Santa's Workshop Toy Forge & Armory:** Upgrade 5 illustrated stations (*Peppermint Economy*, *Sharpened Tinsel*, *Gingerbread Armor*, *Pop-Off Overdrive*, and *Workshop Hearth*) up to Mastery `25/25` with live current-to-next stat previews.
- **Cross-Device Responsive Controls:** Tailored layouts and input modes for desktop, tablet, and iOS/mobile touchscreens (including pinch-to-zoom, swipe-to-dismiss sheets, virtual joystick, and zero external runtime build steps).

---

## Controls

| Action | Desktop Keyboard / Mouse | Touch / Mobile |
| --- | --- | --- |
| Train Units | `1` – `6` (hold to rapid-train) | Tap / hold unit deck cards |
| Army Stances | `Q` Defend · `W` Hold · `E` Swarm | Stance selector buttons |
| Pilot / Cycle Hero | `Tab` or click any allied elf | Tap any allied elf on the battlefield |
| Hero Movement (Piloting) | `W A S D` or Arrow keys (8-way) | On-screen virtual joystick |
| Hero Primary / Special | `Space` (or click/aim) · `Shift` / `B` | On-screen Action & Special buttons |
| Exit Hero Control | `X` or `Esc` | Tap Exit / release button |
| Pop-Off Overdrive | `Space` (when not piloting) or `V` | Tap Pop-Off meter button |
| Blizzard / Sleigh Volley | `F` / `G` | Tap Spell buttons |
| Zoom In / Out / Reset | Scroll wheel · `+` / `-` / `0` | Two-finger pinch or HUD zoom stepper |
| Camera Preset / Speed / Rush | `C` camera · `S` `1×`/`2×` speed · `R` rush wave | HUD controls |
| Pause / Campaign Map | `P` or `Esc` | Top-right Menu button |

---

## Running Locally

Because **Snowbrawl** is completely self-contained in [`index.html`](./index.html) with zero build tools or npm dependencies:

1. **Direct open:** Double-click `index.html` in any modern browser (Chrome, Safari, Firefox, Edge).
2. **Local HTTP server (recommended for mobile testing):**
   ```bash
   python3 -m http.server 8000
   ```
   Then open `http://localhost:8000`.

### Hosting on GitHub Pages

1. Go to **Settings → Pages** in this repository.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Choose branch `main` and folder `/ (root)`, then save.

---

## Repository Structure

- [`index.html`](./index.html) — Complete standalone game build (rendering engine, physics/AI, procedural Web Audio SFX, Arctic Vanguard title screen, Arctic Liquid Glass HUD, inline WebP war map, and save state via `localStorage`).
- [`README.md`](./README.md) — Game overview, controls, and setup guide.
