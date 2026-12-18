import type { City } from "../types/City.ts";
import type { Config } from "../types/Config.ts";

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
