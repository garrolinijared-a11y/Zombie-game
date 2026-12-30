# Hold the Getty

A first-person zombie survival game for phone browsers. Los Angeles is burning, and you are defending the Getty Center from its hilltop.

Everything runs from static files. There is no build step, and Three.js is included in `vendor/three`.

## Controls

| | Phone | Computer |
|---|---|---|
| Move | Left thumb, anywhere on the left side | WASD |
| Aim | Right thumb | Mouse (click to capture) |
| Fire | Hold **Fire**; drag while holding to keep aiming | Left button or space |
| Reload | **Reload** | R |
| Change weapon | **Swap** | Q |
| Shop / start wave / pause | Buttons at the top | B / Enter / P |

## How it plays

- Each wave brings more and slightly tougher zombies, and they begin to climb from more sides. Every kill pays, whoever makes it.
- Between waves, open **Build & buy** for walls, gates, turrets, weapons and repairs.
- Four stairwells marked with green lamps lead to tunnels under the museum. Zombies can't enter and you heal quickly there, but they will attack the museum while you're gone.
- Survivors sometimes come to the gate. Take them in and they hold a post and shoot.
- You lose if you die or the museum falls. Progress saves in your browser between waves. A lost wave can be retried, and you keep half of what you earned.

## Run it locally

Browsers block modules opened straight from disk, so use any web server: `python3 -m http.server`, then open `http://localhost:8000`.

## Code

`js/config.js` holds every balance number and `js/layout.js` the map. `js/look.js` has the shared textures, grime and mist. Three.js r180 is MIT licensed (`vendor/three/LICENSE`). The Rubik Dirt and Barlow Condensed fonts are under the SIL Open Font License (`vendor/fonts`).
