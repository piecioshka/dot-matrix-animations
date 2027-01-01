# Contributing

There is no build step. `index.html` loads classic scripts, so it also works when opened from disk.

| File                       | Role                                                           |
| -------------------------- | -------------------------------------------------------------- |
| `scripts/engine.js`        | Grid, seeded random numbers, palettes, themes                  |
| `scripts/scenes.js`        | The scenes; each one is `setup(ctx)` returning `draw(grid, t)` |
| `scripts/scenes-party.js`  | Twelve more scenes built on the shared parts (`LED.KIT`)       |
| `scripts/scenes-nature.js` | Sky, sea and nature scenes                                     |
| `scripts/scenes-things.js` | Objects, games and patterns                                    |
| `scripts/render.js`        | Draws the grid and the wordmark on a canvas                    |
| `scripts/app.js`           | Gallery, editor, video and image export                        |
| `scripts/i18n.js`          | English and Polish interface text                              |

## Adding a scene

1. Write `setupName(ctx)` in the scene file that fits best. Place everything up front with `ctx.random`; `draw` must depend only on `t` (0 to 8 seconds).
2. Add it to `LED.SCENES`.
3. Add its title and description to both languages in `i18n.js`.

## Checks

```sh
npm install
npm run format:check
npm test
```

Videos are recorded in real time with `MediaRecorder`: MP4 where the browser supports it, WebM otherwise.
