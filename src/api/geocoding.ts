import type { City } from "../types/City.ts";
import { GEOCODING_URL } from "../utils/constants.ts";
import { WeatherError, fetchJson } from "./http.ts";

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
