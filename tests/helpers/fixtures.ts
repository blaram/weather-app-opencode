import type { City } from "../../src/types/City.ts";
import type { Config } from "../../src/types/Config.ts";
import type { ForecastDay } from "../../src/types/Weather.ts";

export function makeCity(overrides: Partial<City> = {}): City {
  return {
    id: 1,
    name: "Madrid",
    admin1: "Madrid",
    country: "España",
    latitude: 40.4168,
    longitude: -3.7038,
    ...overrides,
  };
}

export function makeConfig(overrides: Partial<Config> = {}): Config {
  return {
    version: 1,
    unit: "celsius",
    defaultCityId: null,
    cities: [],
    ...overrides,
  };
}

export function makeForecastDay(
  overrides: Partial<ForecastDay> = {},
): ForecastDay {
  return {
    date: "2026-01-01",
    weatherCode: 0,
    min: 2.5,
    max: 10,
    precipitationProbabilityMax: 10,
    ...overrides,
  };
}

export function makeForecastDays(count = 7): ForecastDay[] {
  return Array.from({ length: count }, (_, index) =>
    makeForecastDay({
      date: `2026-01-${String(index + 1).padStart(2, "0")}`,
      weatherCode: (index * 2) % 99,
      min: index + 1,
      max: index + 10,
      precipitationProbabilityMax: index % 3 === 0 ? null : index * 10,
    }),
  );
}

export function makeForecastResponse(days: ForecastDay[]): unknown {
  return {
    daily: {
      time: days.map((day) => day.date),
      weather_code: days.map((day) => day.weatherCode),
      temperature_2m_max: days.map((day) => day.max),
      temperature_2m_min: days.map((day) => day.min),
      precipitation_probability_max: days.map(
        (day) => day.precipitationProbabilityMax,
      ),
    },
  };
}

export function makeGeocodingResult(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    name: "Madrid",
    latitude: 40.4168,
    longitude: -3.7038,
    country: "España",
    admin1: "Madrid",
    ...overrides,
  };
}

export function makeGeocodingResponse(results: unknown[]): unknown {
  return { results };
}

export const madrid = makeCity();
export const ottawa = makeCity({
  id: 6094817,
  name: "Ottawa",
  admin1: "Ontario",
  country: "Canadá",
  latitude: 45.41117,
  longitude: -75.69812,
});
export const buenosAires = makeCity({
  id: 3435910,
  name: "Buenos Aires",
  admin1: "Ciudad Autónoma de Buenos Aires",
  country: "Argentina",
  latitude: -34.61315,
  longitude: -58.37723,
});
