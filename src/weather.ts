import { parseCity, type City, type Unit } from "./config.ts";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const TIMEOUT_MS = 10_000;

export class WeatherError extends Error {
  override name = "WeatherError";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function fetchJson(url: URL): Promise<unknown> {
  let response: Response;

  try {
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new WeatherError(
      "No se pudo conectar con el servicio del clima. Revisa tu conexión a internet.",
    );
  }

  if (!response.ok) {
    throw new WeatherError(
      `El servicio del clima respondió con un error (HTTP ${response.status}). Intenta de nuevo más tarde.`,
    );
  }

  try {
    return (await response.json()) as unknown;
  } catch {
    throw new WeatherError("El servicio del clima devolvió una respuesta inválida.");
  }
}

function geocodingResults(data: unknown): City[] {
  if (!isRecord(data) || !Array.isArray(data.results)) return [];

  const cities: City[] = [];
  const seenIds = new Set<number>();

  for (const entry of data.results) {
    const city = parseCity(entry);
    if (!city || seenIds.has(city.id)) continue;

    seenIds.add(city.id);
    cities.push(city);
  }

  return cities;
}

export async function searchCities(name: string, count = 5): Promise<City[]> {
  const url = new URL(GEOCODING_URL);
  url.searchParams.set("name", name);
  url.searchParams.set("count", String(count));
  url.searchParams.set("language", "es");
  url.searchParams.set("format", "json");

  const data = await fetchJson(url);
  const cities = geocodingResults(data);

  if (cities.length === 0) {
    throw new WeatherError(`No se encontró la ciudad «${name}».`);
  }

  return cities;
}

function currentTemperature(data: unknown): number | null {
  if (!isRecord(data) || !isRecord(data.current)) return null;

  const temperature = data.current.temperature_2m;

  return typeof temperature === "number" && Number.isFinite(temperature)
    ? temperature
    : null;
}

export async function getTemperature(city: City, unit: Unit): Promise<number> {
  const url = new URL(FORECAST_URL);
  url.searchParams.set("latitude", String(city.latitude));
  url.searchParams.set("longitude", String(city.longitude));
  url.searchParams.set("current", "temperature_2m");
  if (unit === "fahrenheit") {
    url.searchParams.set("temperature_unit", "fahrenheit");
  }

  const data = await fetchJson(url);
  const temperature = currentTemperature(data);

  if (temperature === null) {
    throw new WeatherError(
      "El servicio del clima no devolvió una temperatura válida.",
    );
  }

  return temperature;
}
