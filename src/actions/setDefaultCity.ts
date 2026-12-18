import { setDefaultCity } from "../storage/citiesStorage.ts";
import type { Config } from "../types/Config.ts";
import { selectCity } from "../presentation/input.ts";
import { renderCityList, showSuccess } from "../presentation/output.ts";
import { persist } from "./persist.ts";

export async function setDefaultCityFlow(config: Config): Promise<Config> {
  if (config.cities.length === 0) {
    console.log(
      "\n  No tienes ciudades guardadas. Usa la opción 3 para agregar una.",
    );
    return config;
  }

  console.log(`\n  Ciudades guardadas:\n${renderCityList(config)}`);

  const city = await selectCity(config.cities);
  if (!city) return config;

  const updated = setDefaultCity(config, city.id);
  await persist(updated);

  showSuccess(`${city.name} es ahora tu ciudad default.`);

  return updated;
}
