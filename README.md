# Orrery Sextant

A 2D celestial-alignment browser game built with **HTML5**, **CSS3**, **Vanilla JavaScript (ES Modules)**, and the **HTML5 Canvas 2D API** — with **zero external runtime dependencies**.

Sight the orbiting planets at the tips of their brass epicycle arms, anticipate smooth retrograde reversals, dodge drifting sea shoals, and avoid unstable floor tiles that collapse exactly **2.0 seconds** after contact.

## Controls

| Input | Action |
| :--- | :--- |
| `A` / `D` or `←` / `→` | Rotate the sextant index arm |
| `W` / `S` or `↑` / `↓` | Extend or retract the sighting reticle |
| `Mouse` | Aim the reticle directly (conflict-free with keyboard) |
| `Mouse Wheel` | Fine radial trim inside instrument bounds |
| `Shift` | Precision fine-adjustment mode (`0.35×` speed) |
| `Space` / `Left Click` | Hold sighting lock to complete alignment |
| `P` / `Esc` | Pause or resume |
| `R` | Restart the active level |
| `Sound On/Off` (HUD) | Toggle synthesized Web Audio feedback |

## Technology Stack

- **Markup & Layout:** HTML5, CSS3 (responsive full-viewport `#stage` layout)
- **Language:** Vanilla JavaScript (ES Modules, zero npm dependencies)
- **Rendering:** HTML5 Canvas 2D API + 7 lightweight SVG vector assets loaded via `assets/manifest.json`
- **Audio:** Zero-dependency Web Audio API synthesizer (`src/core/audio.js`)
- **Testing:** Node.js built-in test runner (`node --test`) + syntax verification (`node --check`)

## Five Playable Levels

Levels unlock sequentially as you complete each alignment, with best clear times persisted in `localStorage`.

| Level | Name | Theme & Geometry | Target(s) | Tempo | Angle Tol. | Hold Time | Shoals | Unstable Tiles | Notes |
| :---: | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **I** | Inner Meridian | Solar Amber · Meridian | Mercury | `0.90×` | `±7.0°` | `0.65 s` | 1 | 2 | Steady prograde intro |
| **II** | Morning Star | Twilight Rose · Crescent | Venus | `1.00×` | `±5.8°` | `0.80 s` | 2 | 3 | `2×` lock speed in retrograde (`↺`) |
| **III** | Vernal Arc | Emerald · Astrolabe | Venus → Earth | `1.10×` | `±5.0°` | `0.78 s` each | 2 | 4 | Cross-ring transit |
| **IV** | Red Opposition | Crimson · Storm Radar | Mars | `1.38×` | `±4.4°` | `1.00 s` | 3 | 5 | High-tempo outer ring storm |
| **V** | Grand Conjunction | Astral Violet · Zodiac | Mercury → Venus → Earth → Mars | `1.22×` | `±4.8°` | `0.70 s` each | 4 | 6 | Constellation beams, `1.5×` retro boost, `90 s` limit |

## Running Locally

Requires Node.js `>= 18`.

```bash
npm start
```

Open `http://127.0.0.1:4173` in your browser.

## Verification

```bash
npm run check   # Syntax-check all JavaScript modules
npm test        # Run all unit, integration, level, and stress tests
```

## Performance Notes

- **Offscreen background caching:** Starfield, level tint, vignette, and static orbital tracks are rasterized once per level theme and blitted via a single `drawImage()` call.
- **Zero-allocation hot path:** Epicycle kinematics, alignment metrics, sea shoals, and unstable floor tiles reuse pre-allocated buffers inside the fixed `60 Hz` timestep loop.
- **O(1) lookups:** Planetary body metadata and indices use precomputed `Map` instances rather than repeated array scans.

## Project Structure

```text
├── assets/
│   ├── manifest.json
│   └── images/          # starfield, sextant ring, sun, 4 planets (SVG)
├── src/
│   ├── config.js
│   ├── main.js
│   ├── core/            # assets, audio, canvas, errors, game, input, progression, state
│   ├── game/            # alignment, collision, epicycles, player, shoals, tiles
│   ├── levels/          # metadata, level1–level5, index registry
│   ├── render/          # renderer, sprites
│   └── ui/              # ui manager & HUD
├── tests/               # 9 automated test suites (53 tests)
├── index.html
├── styles.css
├── server.js
└── package.json
```
