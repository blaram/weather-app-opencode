import { getForecast } from "../api/weather.ts";
import { getDefaultCity } from "../storage/configStorage.ts";
import type { City } from "../types/City.ts";
import type { Config, Unit } from "../types/Config.ts";
import { ask } from "../presentation/input.ts";
import { renderForecastMenu } from "../presentation/menu.ts";
import { showError } from "../presentation/output.ts";
import { forEachCity, withSpinner } from "../presentation/progress.ts";
import { errorMessage } from "../utils/errors.ts";
import { cityLabel, renderForecast } from "../utils/format.ts";

async function showForecastForCity(city: City, unit: Unit): Promise<void> {
  console.log("");
  console.log(`Consultando el pronóstico de ${city.name}...`);

  try {
    const days = await withSpinner(
      `Consultando el pronóstico de ${city.name}...`,
      () => getForecast(city, unit),
    );
    console.log(`\n${renderForecast(city, days, unit)}`);
  } catch (error) {
    showError(errorMessage(error));
  }
}

async function showDefaultForecast(config: Config): Promise<void> {
  const city = getDefaultCity(config);

  if (!city) {
    console.log(
      "\n  No hay una ciudad default. Usa la opción 3 para agregar una.",
    );
    return;
  }

  await showForecastForCity(city, config.unit);
}

async function showAllForecasts(config: Config): Promise<void> {
  if (config.cities.length === 0) {
    console.log(
      "\n  No tienes ciudades guardadas. Usa la opción 3 para agregar una.",
    );
    return;
  }

  console.log("");
  console.log(
    `Consultando el pronóstico de ${config.cities.length} ciudad(es)...`,
  );
  const results = await forEachCity(config.cities, "pronóstico", (city) =>
    getForecast(city, config.unit),
  );

  for (const result of results) {
    console.log("");
    if (result.ok) {
      console.log(renderForecast(result.city, result.value, config.unit));
    } else {
      console.log(`  ${cityLabel(result.city)}`);
      showError(errorMessage(result.error));
    }
  }
}

export async function forecastFlow(config: Config): Promise<void> {
  console.log(renderForecastMenu(config));
  const option = await ask("  Selecciona una opción: ");

  switch (option) {
    case "1":
      await showDefaultForecast(config);
      return;
    case "2":
      await showAllForecasts(config);
      return;
    case "0":
    case "":
      return;
    default:
      showError("Opción inválida.");
  }
}
