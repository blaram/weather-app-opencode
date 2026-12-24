# AGENTS.md

Weather CLI with a Spanish-language UI, built with Bun and OpenMeteo. The app is implemented and working: interactive menu, saved cities, current weather, 7-day forecast, and persistence. `README.md` is the product spec (menu layout, options, API examples).

## Commands

- Install: `bun install`
- Run: `bun run start` (or `bun run src/index.ts`)
- Dev: `bun run dev` (`bun run src/index.ts --watch`)
- Typecheck: `bun check` (or `bun run check`) — uses `tsconfig.json` (Bun's built-in checker, not `tsc --noEmit`)
- Tests: `bun run test` (or `bun test tests`) — suite in `tests/` using `bun:test`, no network calls (fetch is mocked; CLI e2e uses a preload stub)
- Standalone binary: `bun run build` → runs `bun run test` first and only compiles `./weather` if tests pass. The gate lives in the `build` script; the manual `bun build --compile src/index.ts --outfile weather` bypasses it.

Use Bun only: no `npm`/`npx`/`node`/`ts-node`/`jest`/`vitest`. `bun-instructions.md` holds the full Bun defaults (native APIs, `bun:test`, etc.); follow it.

## Conventions

- User-facing strings and prompts stay in Spanish, matching the menu mockup in `README.md`.
- `tsconfig.json` is strict with `noUncheckedIndexedAccess` and `verbatimModuleSyntax`; relative imports may include `.ts` extensions (`allowImportingTsExtensions`, `noEmit`).
- No linter, formatter, or CI config exists; the package scripts are `start`, `dev`, `test`, `check`, and `build`. Don't claim otherwise or add tooling unless asked.

## Weather API

Sequential calls, per `README.md`:

1. Geocode the city: `https://geocoding-api.open-meteo.com/v1/search?name=<city>&count=5&language=es&format=json`
2. Current weather for the selected `latitude`/`longitude`: `https://api.open-meteo.com/v1/forecast?latitude=<lat>&longitude=<lon>&current=temperature_2m`
3. 7-day forecast: `https://api.open-meteo.com/v1/forecast?latitude=<lat>&longitude=<lon>&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=auto`

Notes:

- Geocoding can return multiple results; the UI lets the user pick one. Duplicate IDs are filtered out, and coordinates are shown when labels collide.
- A failed geocode comes back with no/empty `results`, not an HTTP error — handle that case explicitly.
- When the configured unit is Fahrenheit, add `temperature_unit=fahrenheit` to forecast requests.
- API/network failures are surfaced as `WeatherError` with Spanish messages (connection issues, non-OK HTTP responses, invalid JSON, missing/invalid data).

## Scope notes

- Menu features: current weather for default city, current weather for all saved cities, search/add city, delete city, set default city, 7-day forecast (default city or all cities), settings (°C/°F), exit. The main menu is a registry of actions in `src/presentation/menu.ts` registered from `src/index.ts`; adding an option means one entry there (no switch to update).
- `src/utils/errors.ts` defines `AppError` and `errorMessage()`; `WeatherError` extends it so all user-facing failures keep their Spanish message.
- Saved cities and the default city survive restarts: `src/storage/configStorage.ts` writes them to `$XDG_CONFIG_HOME` (default `~/.config`)/`weather-cli/config.json` using an atomic temp-file + rename. Corrupt/unreadable config falls back to defaults with a warning.
- UI uses colors (cyan menu/prompts, yellow temperatures, green success, red errors) with `NO_COLOR`/`FORCE_COLOR`/non-TTY handling in `src/utils/colors.ts`.
- Async operations show a spinner in TTY terminals (static message otherwise), including progress when fetching weather/forecast for all cities.
- Input is closed cleanly on exit/EOF (`InputClosed`) to avoid leaving the terminal hanging.
