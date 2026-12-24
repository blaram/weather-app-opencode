import { getTemperature } from "../api/weather.ts";
import { getDefaultCity } from "../storage/configStorage.ts";
import type { City } from "../types/City.ts";
import type { Config, Unit } from "../types/Config.ts";
import { forEachCity, withSpinner } from "../presentation/progress.ts";
import { showError } from "../presentation/output.ts";
import { color } from "../utils/colors.ts";
import { errorMessage } from "../utils/errors.ts";
import { cityLabel, formatTemperature } from "../utils/format.ts";

async function fetchAndShow(city: City, unit: Unit): Promise<void> {
  console.log("");
  console.log(`Consultando el clima de ${city.name}...`);

  try {
    const temperature = await withSpinner(
      `Consultando el clima de ${city.name}...`,
      () => getTemperature(city, unit),
    );
    console.log(
      `\n  ${cityLabel(city)} — ${color.yellow(formatTemperature(temperature, unit))}`,
    );
  } catch (error) {
    showError(errorMessage(error));
  }
}

export async function showDefaultWeather(config: Config): Promise<void> {
  const city = getDefaultCity(config);

  if (!city) {
    console.log(
      "\n  No hay una ciudad default. Usa la opción 3 para agregar una.",
    );
    return;
  }

  await fetchAndShow(city, config.unit);
}

export async function showAllWeather(config: Config): Promise<void> {
  if (config.cities.length === 0) {
    console.log(
      "\n  No tienes ciudades guardadas. Usa la opción 3 para agregar una.",
    );
    return;
  }

  console.log("");
  console.log(
    `Consultando el clima de ${config.cities.length} ciudad(es)...`,
  );
  const results = await forEachCity(config.cities, "clima", (city) =>
    getTemperature(city, config.unit),
  );

  console.log("");

  for (const result of results) {
    const marker = result.city.id === config.defaultCityId ? " (default)" : "";

    if (result.ok) {
      console.log(
        `  ${cityLabel(result.city)}${marker} — ${color.yellow(formatTemperature(result.value, config.unit))}`,
      );
    } else {
      console.log(
        `  ${cityLabel(result.city)}${marker} — ${color.red(`Error: ${errorMessage(result.error)}`)}`,
      );
    }
  }
}
