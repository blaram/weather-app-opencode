import {
  addCity,
  getDefaultCity,
  hasCity,
  loadConfig,
  removeCity,
  saveConfig,
  setDefaultCity,
  setUnit,
  type City,
  type Config,
  type Unit,
} from "./src/config.ts";
import { color } from "./src/colors.ts";
import { AppError } from "./src/errors.ts";
import {
  getForecast,
  getTemperature,
  searchCities,
} from "./src/weather.ts";
import {
  ask,
  cityLabel,
  closeInput,
  confirm,
  forEachCity,
  formatTemperature,
  InputClosed,
  pause,
  renderCityList,
  renderCityOptions,
  renderForecast,
  renderForecastMenu,
  selectCity,
  showError,
  showSuccess,
  showWarning,
  unitSymbol,
  withSpinner,
} from "./src/ui.ts";
import { defineActions, selectAction } from "./src/menu.ts";

async function persist(config: Config): Promise<void> {
  try {
    await saveConfig(config);
  } catch {
    showError(
      "No se pudo guardar la configuración. Revisa los permisos del archivo.",
    );
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof AppError) return error.message;

  return "Ocurrió un error inesperado. Intenta de nuevo.";
}

async function fetchAndShow(city: City, unit: Unit): Promise<void> {
  console.log("");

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

async function showDefaultWeather(config: Config): Promise<void> {
  const city = getDefaultCity(config);

  if (!city) {
    console.log(
      "\n  No hay una ciudad default. Usa la opción 3 para agregar una.",
    );
    return;
  }

  await fetchAndShow(city, config.unit);
}

async function showAllWeather(config: Config): Promise<void> {
  if (config.cities.length === 0) {
    console.log(
      "\n  No tienes ciudades guardadas. Usa la opción 3 para agregar una.",
    );
    return;
  }

  console.log("");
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

async function showForecastForCity(city: City, unit: Unit): Promise<void> {
  console.log("");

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

async function forecastFlow(config: Config): Promise<void> {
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

async function addCityFlow(config: Config): Promise<Config> {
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

async function removeCityFlow(config: Config): Promise<Config> {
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

async function setDefaultCityFlow(config: Config): Promise<Config> {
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

async function settingsFlow(config: Config): Promise<Config> {
  console.log(`\n  Unidad actual: ${unitSymbol(config.unit)}`);
  console.log("  1. Celsius (°C)");
  console.log("  2. Fahrenheit (°F)");
  console.log("  0. Volver");

  const option = await ask("  Selecciona una opción: ");
  if (option === "" || option === "0") return config;

  let unit: Unit | null = null;

  if (option === "1") {
    unit = "celsius";
  } else if (option === "2") {
    unit = "fahrenheit";
  } else {
    showError("Opción inválida.");
    return config;
  }

  const updated = setUnit(config, unit);
  await persist(updated);

  showSuccess(`Unidad actualizada a ${unitSymbol(unit)}.`);

  return updated;
}

async function main(): Promise<void> {
  const { config: loadedConfig, warning } = await loadConfig();
  let config: Config = loadedConfig;

  const mainActions = defineActions([
    {
      key: "1",
      label: "1. Clima de ciudad default",
      run: async (current) => {
        await showDefaultWeather(current);
      },
    },
    {
      key: "2",
      label: (current) =>
        `2. Clima de todas las ciudades (${current.cities.length})`,
      run: async (current) => {
        await showAllWeather(current);
      },
    },
    {
      key: "3",
      label: "3. Buscar y agregar ciudad",
      run: (current) => addCityFlow(current),
    },
    {
      key: "4",
      label: "4. Eliminar ciudad",
      run: (current) => removeCityFlow(current),
    },
    {
      key: "5",
      label: "5. Establecer ciudad default",
      run: (current) => setDefaultCityFlow(current),
    },
    {
      key: "6",
      label: "6. Pronóstico de 7 días",
      run: async (current) => {
        await forecastFlow(current);
      },
    },
    {
      key: "8",
      label: (current) => `8. Ajustes (${unitSymbol(current.unit)})`,
      run: (current) => settingsFlow(current),
    },
    {
      key: "9",
      label: "9. Salir",
      exit: true,
      run: async () => {
        console.log("\n  ¡Hasta luego!\n");
      },
    },
  ]);

  console.log("\n  Bienvenido a Weather CLI.");
  if (warning) showWarning(warning);

  try {
    while (true) {
      const action = await selectAction(
        mainActions,
        config,
        "Opción inválida. Elige una opción del menú.",
      );

      if (action) {
        config = (await action.run(config)) ?? config;
        if (action.exit) return;
      }

      await pause();
    }
  } finally {
    closeInput();
  }
}

main().catch((error: unknown) => {
  closeInput();

  if (error instanceof InputClosed) {
    console.log("\n\n  ¡Hasta luego!\n");
    process.exit(0);
  }

  console.error("\n  Error inesperado:", error);
  process.exit(1);
});
