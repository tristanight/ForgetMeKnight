# Run version 1.0.0

Use Node.js 22 LTS and npm. From the directory containing package-lock.json, install the locked dependencies and start the local development server.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local address reported by Vite, normally http://127.0.0.1:3000. Stop with Ctrl+C. To check types and preview the production output, run

```sh
npm run typecheck
npm run build
npm run preview -- --host 127.0.0.1
```

The build checks TypeScript and writes a static site to dist/. Serve that directory at the site root. Opening the source HTML directly skips the TypeScript build. For a project subdirectory, configure the Vite base and verify both fonts, the favicon and a fresh page load under the final path.

## Source map

- src/main.ts connects controls, responsive sizing and the developer interface. src/ui.ts and src/styles.css handle panels, captions and the HUD.
- src/game/game.ts manages state, scoring and collisions. constants.ts holds tuning. player.ts and input.ts manage motion and buffered controls.
- world.ts, cutscene.ts and obstacles.ts draw the route and stage encounters. rng.ts supplies random choices.
- art/sprites.ts, pixel.ts and palette.ts create the pixel art. audio.ts synthesises music and effects. Keep both OFL notices with the fonts in public/fonts.

## Smoke test

Check a short hop, held jump, second jump, duck, pause, sound and retry. Test touch and keyboard on both sides of the 700 CSS pixel breakpoint. Check the 600-point light change, 1,200-point rescue, five-count and 6,000-point loop. Confirm a single princess during the transfer and a river sweep in Water.

The original local debug interface exposes window.__GFMN.snapshot() and score and spawn controls. Use a separate test profile for scores. Measure actual speed during normal play. The score setter uses a different speed multiplier. Local records are for personal play.

*Prepared by: ChatGPT (agent) for DrZoidArt, founder of GFMN.*
