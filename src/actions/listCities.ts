import type { City } from "../types/City.ts";
import type { Config } from "../types/Config.ts";
import { selectCity } from "../presentation/input.ts";
import { renderCityList } from "../presentation/output.ts";

export function listSavedCities(config: Config): void {
  console.log(`\n  Ciudades guardadas:\n${renderCityList(config)}`);
}

export async function pickSavedCity(config: Config): Promise<City | null> {
  listSavedCities(config);
  return selectCity(config.cities);
}
