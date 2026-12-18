import { parseCity, type City, type Unit } from "./config.ts";
import { AppError } from "./errors.ts";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const TIMEOUT_MS = 10_000;

export type ForecastDay = {
  date: string;
  weatherCode: number;
  min: number;
  max: number;
  precipitationProbabilityMax: number | null;
};

export class WeatherError extends AppError {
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

function numberArray(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;

  const numbers: number[] = [];

  for (const entry of value) {
    if (typeof entry !== "number" || !Number.isFinite(entry)) return null;
    numbers.push(entry);
  }

  return numbers;
}

function stringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;

  const strings: string[] = [];

  for (const entry of value) {
    if (typeof entry !== "string" || entry.trim().length === 0) return null;
    strings.push(entry);
  }

  return strings;
}

function optionalNumberArray(value: unknown, length: number): Array<number | null> | null {
  if (!Array.isArray(value) || value.length !== length) return null;

  const numbers: Array<number | null> = [];

  for (const entry of value) {
    if (entry === null) {
      numbers.push(null);
      continue;
    }

    if (typeof entry !== "number" || !Number.isFinite(entry)) return null;
    numbers.push(entry);
  }

  return numbers;
}

function dailyForecast(data: unknown): ForecastDay[] | null {
  if (!isRecord(data) || !isRecord(data.daily)) return null;

  const daily = data.daily;
  const dates = stringArray(daily.time);
  const codes = numberArray(daily.weather_code);
  const maxTemps = numberArray(daily.temperature_2m_max);
  const minTemps = numberArray(daily.temperature_2m_min);

  if (!dates || !codes || !maxTemps || !minTemps) return null;

  const length = dates.length;
  if (
    length === 0 ||
    codes.length !== length ||
    maxTemps.length !== length ||
    minTemps.length !== length
  ) {
    return null;
  }

  const precipitation = optionalNumberArray(
    daily.precipitation_probability_max,
    length,
  );
  if (!precipitation) return null;

  return dates.map((date, index) => {
    const weatherCode = codes[index];
    const min = minTemps[index];
    const max = maxTemps[index];
    const precipitationProbabilityMax = precipitation[index];

    if (
      weatherCode === undefined ||
      min === undefined ||
      max === undefined ||
      precipitationProbabilityMax === undefined
    ) {
      return null;
    }

    return {
      date,
      weatherCode,
      min,
      max,
      precipitationProbabilityMax,
    };
  }).filter((day): day is ForecastDay => day !== null);
}

export async function getForecast(city: City, unit: Unit): Promise<ForecastDay[]> {
  const url = new URL(FORECAST_URL);
  url.searchParams.set("latitude", String(city.latitude));
  url.searchParams.set("longitude", String(city.longitude));
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
  );
  url.searchParams.set("forecast_days", "7");
  url.searchParams.set("timezone", "auto");
  if (unit === "fahrenheit") {
    url.searchParams.set("temperature_unit", "fahrenheit");
  }

  const data = await fetchJson(url);
  const days = dailyForecast(data);

  if (!days || days.length === 0) {
    throw new WeatherError(
      "El servicio del clima no devolvió un pronóstico válido.",
    );
  }

  return days;
}
