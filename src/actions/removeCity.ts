import { removeCity } from "../storage/citiesStorage.ts";
import type { Config } from "../types/Config.ts";
import { confirm, selectCity } from "../presentation/input.ts";
import { renderCityList, showSuccess } from "../presentation/output.ts";
import { cityLabel } from "../utils/format.ts";
import { persist } from "./persist.ts";

export async function removeCityFlow(config: Config): Promise<Config> {
  if (config.cities.length === 0) {
    console.log(
      "\n  No tienes ciudades guardadas. Usa la opción 3 para agregar una.",
    );
    return config;
  }

  console.log(`\n  Ciudades guardadas:\n${renderCityList(config)}`);

  const city = await selectCity(config.cities);
  if (!city) return config;

  if (!(await confirm(`  ¿Eliminar ${cityLabel(city)}? (s/n): `))) {
    console.log("\n  No se eliminó la ciudad.");
    return config;
  }

  const updated = removeCity(config, city.id);
  await persist(updated);

  showSuccess(`${city.name} se eliminó de tu lista.`);
  if (updated.defaultCityId === null && config.defaultCityId === city.id) {
    console.log(
      "  No tienes una ciudad default. Usa la opción 5 para establecer una.",
    );
  }

  return updated;
}
