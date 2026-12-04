import { mkdir, rename } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export type Unit = "celsius" | "fahrenheit";

export type City = {
  id: number;
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
};

export type Config = {
  version: 1;
  unit: Unit;
  defaultCityId: number | null;
  cities: City[];
};

const CONFIG_DIR = "weather-cli";
const CONFIG_FILE = "config.json";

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

export function parseCity(value: unknown): City | null {
  if (!isRecord(value)) return null;

  const { id, name, latitude, longitude } = value;

  if (typeof id !== "number" || !Number.isFinite(id)) return null;
  if (typeof name !== "string" || name.trim().length === 0) return null;
  if (typeof latitude !== "number" || !Number.isFinite(latitude)) return null;
  if (typeof longitude !== "number" || !Number.isFinite(longitude)) return null;

  const city: City = {
    id,
    name: name.trim(),
    latitude,
    longitude,
  };

  if (typeof value.country === "string" && value.country.trim().length > 0) {
    city.country = value.country.trim();
  }

  if (typeof value.admin1 === "string" && value.admin1.trim().length > 0) {
    city.admin1 = value.admin1.trim();
  }

  return city;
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

export function hasCity(config: Config, city: City): boolean {
  return config.cities.some(
    (saved) =>
      saved.id === city.id ||
      (saved.latitude === city.latitude && saved.longitude === city.longitude),
  );
}

export function addCity(config: Config, city: City): Config {
  if (hasCity(config, city)) return config;

  return {
    ...config,
    cities: [...config.cities, city],
    defaultCityId: config.defaultCityId ?? city.id,
  };
}

export function removeCity(config: Config, id: number): Config {
  const cities = config.cities.filter((city) => city.id !== id);
  if (cities.length === config.cities.length) return config;

  return {
    ...config,
    cities,
    defaultCityId: config.defaultCityId === id ? null : config.defaultCityId,
  };
}

export function setDefaultCity(config: Config, id: number): Config {
  if (!config.cities.some((city) => city.id === id)) return config;

  return { ...config, defaultCityId: id };
}

export function setUnit(config: Config, unit: Unit): Config {
  return { ...config, unit };
}

export function getDefaultCity(config: Config): City | null {
  if (config.defaultCityId === null) return null;

  return config.cities.find((city) => city.id === config.defaultCityId) ?? null;
}
