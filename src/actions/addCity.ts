import { searchCities } from "../api/geocoding.ts";
import { addCity, hasCity } from "../storage/citiesStorage.ts";
import type { City } from "../types/City.ts";
import type { Config } from "../types/Config.ts";
import { ask, confirm, selectCity } from "../presentation/input.ts";
import { renderCityOptions, showError, showSuccess } from "../presentation/output.ts";
import { withSpinner } from "../presentation/progress.ts";
import { errorMessage } from "../utils/errors.ts";
import { cityLabel } from "../utils/format.ts";
import { persist } from "./persist.ts";

export async function addCityFlow(config: Config): Promise<Config> {
  const name = await ask("\n  Nombre de la ciudad (0 para volver): ");
  if (name === "" || name === "0") return config;

  console.log("");

  let candidates: City[];
  try {
    candidates = await withSpinner(`Buscando «${name}»...`, () =>
      searchCities(name),
    );
  } catch (error) {
    showError(errorMessage(error));
    return config;
  }

  let city: City | null = candidates[0] ?? null;

  if (candidates.length > 1) {
    console.log("\n  Se encontraron varias ciudades:\n");
    console.log(renderCityOptions(candidates));
    city = await selectCity(candidates, "  Número de ciudad (0 para volver): ");
  }

  if (!city) return config;

  if (hasCity(config, city)) {
    console.log(`\n  ${cityLabel(city)} ya está en tu lista.`);
    return config;
  }

  console.log(`\n  Encontrada: ${cityLabel(city)}`);
  console.log(`  Coordenadas: ${city.latitude}, ${city.longitude}`);

  if (!(await confirm("  ¿Agregar a tu lista? (s/n): "))) {
    console.log("\n  No se agregó la ciudad.");
    return config;
  }

  const hadNoDefault = config.defaultCityId === null;
  const updated = addCity(config, city);
  await persist(updated);

  showSuccess(`${city.name} se agregó a tu lista.`);
  if (hadNoDefault) {
    console.log("  También se estableció como ciudad default.");
  }

  return updated;
}
