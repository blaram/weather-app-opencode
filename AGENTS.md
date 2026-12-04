# AGENTS.md

Weather CLI with a Spanish-language UI, built with Bun and OpenMeteo. `index.ts` is still the `bun init` stub, so most work is greenfield. `README.md` is the product spec (menu layout, options, API examples).

## Commands

- Install: `bun install`
- Run: `bun index.ts`
- Typecheck: `bun run typecheck` → `bun check` (Bun's built-in checker, not `tsc --noEmit`)
- Tests: `bun test` (no test files exist yet)
- Standalone binary (README's delivery target, not yet scripted): `bun build --compile index.ts --outfile weather`

Use Bun only: no `npm`/`npx`/`node`/`ts-node`/`jest`/`vitest`. `bun-instructions.md` holds the full Bun defaults (native APIs, `bun:test`, etc.); follow it.

## Conventions

- User-facing strings and prompts stay in Spanish, matching the menu mockup in `README.md`.
- `tsconfig.json` is strict with `noUncheckedIndexedAccess` and `verbatimModuleSyntax`; relative imports may include `.ts` extensions (`allowImportingTsExtensions`, `noEmit`).
- No linter, formatter, build script, or CI config exists. Don't claim they do or add tooling unless asked.

## Weather API

Two sequential calls, per `README.md`:

1. Geocode the city: `https://geocoding-api.open-meteo.com/v1/search?name=<city>&count=1&language=es&format=json`
2. Fetch weather with the returned `latitude`/`longitude`: `https://api.open-meteo.com/v1/forecast?latitude=<lat>&longitude=<lon>&current=temperature_2m`

A failed geocode comes back with no/empty `results`, not an HTTP error — handle that case explicitly.

## Scope notes

- Menu features: current city weather, weather for all saved cities, search/add city, delete city, set default city, settings (units, °C), exit.
- Saved cities and the default city must survive restarts; no storage mechanism or persistence code exists yet.
