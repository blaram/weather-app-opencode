# AGENTS.md

Weather CLI with a Spanish-language UI, built with Bun and OpenMeteo. The app is implemented and working: interactive menu, saved cities, and persistence. `README.md` is the product spec (menu layout, options, API examples).

## Commands

- Install: `bun install`
- Run: `bun run start` (or `bun index.ts`)
- Dev: `bun run dev` (`bun index.ts --watch`)
- Typecheck: `bun check` — there is no `typecheck` script; `bun check` uses `tsconfig.json` (Bun's built-in checker, not `tsc --noEmit`)
- Tests: `bun test` (no test files exist yet)
- Standalone binary: `bun run build` → `./weather` (already compiled at the repo root); manual equivalent is `bun build --compile index.ts --outfile weather`

Use Bun only: no `npm`/`npx`/`node`/`ts-node`/`jest`/`vitest`. `bun-instructions.md` holds the full Bun defaults (native APIs, `bun:test`, etc.); follow it.

## Conventions

- User-facing strings and prompts stay in Spanish, matching the menu mockup in `README.md`.
- `tsconfig.json` is strict with `noUncheckedIndexedAccess` and `verbatimModuleSyntax`; relative imports may include `.ts` extensions (`allowImportingTsExtensions`, `noEmit`).
- No linter, formatter, or CI config exists; there is only a `build` script. Don't claim otherwise or add tooling unless asked.

## Weather API

Two sequential calls, per `README.md`:

1. Geocode the city: `https://geocoding-api.open-meteo.com/v1/search?name=<city>&count=1&language=es&format=json`
2. Fetch weather with the returned `latitude`/`longitude`: `https://api.open-meteo.com/v1/forecast?latitude=<lat>&longitude=<lon>&current=temperature_2m`

A failed geocode comes back with no/empty `results`, not an HTTP error — handle that case explicitly.

## Scope notes

- Menu features: current city weather, weather for all saved cities, search/add city, delete city, set default city, settings (units, °C), exit.
- Saved cities and the default city survive restarts: `src/config.ts` writes them to `$XDG_CONFIG_HOME` (default `~/.config`)/`weather-cli/config.json` using an atomic temp-file + rename.
