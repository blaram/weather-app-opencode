import { mkdir, rename } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { parseCity } from "../api/geocoding.ts";
import type { City } from "../types/City.ts";
import type { Config } from "../types/Config.ts";
import { CONFIG_DIR, CONFIG_FILE } from "../utils/constants.ts";

export function defaultConfig(): Config {
  return {
    version: 1,
    unit: "celsius",
    defaultCityId: null,
    cities: [],
  };
}

export function configPath(): string {
  const xdgConfigHome = process.env.XDG_CONFIG_HOME?.trim();
  const configHome =
    xdgConfigHome && xdgConfigHome.length > 0
      ? xdgConfigHome
      : join(homedir(), ".config");

  return join(configHome, CONFIG_DIR, CONFIG_FILE);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function normalizeConfig(value: unknown): Config {
  const config = defaultConfig();
  if (!isRecord(value)) return config;

  if (value.unit === "celsius" || value.unit === "fahrenheit") {
    config.unit = value.unit;
  }

  if (Array.isArray(value.cities)) {
    const seenIds = new Set<number>();

    for (const entry of value.cities) {
      const city = parseCity(entry);
      if (!city || seenIds.has(city.id)) continue;

      seenIds.add(city.id);
      config.cities.push(city);
    }
  }

  if (
    typeof value.defaultCityId === "number" &&
    config.cities.some((city) => city.id === value.defaultCityId)
  ) {
    config.defaultCityId = value.defaultCityId;
  }

  return config;
}

export async function loadConfig(
  path = configPath(),
): Promise<{ config: Config; warning?: string }> {
  const file = Bun.file(path);

  if (!(await file.exists())) {
    return { config: defaultConfig() };
  }

  try {
    const raw: unknown = await file.json();
    return { config: normalizeConfig(raw) };
  } catch {
    return {
      config: defaultConfig(),
      warning: `No se pudo leer la configuración en ${path}. Se usarán los valores por defecto.`,
    };
  }
}

export async function saveConfig(config: Config, path = configPath()): Promise<void> {
  await mkdir(dirname(path), { recursive: true });

  const temporaryPath = `${path}.tmp`;
  await Bun.write(temporaryPath, `${JSON.stringify(config, null, 2)}\n`);
  await rename(temporaryPath, path);
}

export function getDefaultCity(config: Config): City | null {
  if (config.defaultCityId === null) return null;

  return config.cities.find((city) => city.id === config.defaultCityId) ?? null;
}
