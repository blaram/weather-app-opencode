import { addCityFlow } from "./actions/addCity.ts";
import { settingsFlow } from "./actions/changeSettings.ts";
import { forecastFlow } from "./actions/getForecast.ts";
import { showAllWeather, showDefaultWeather } from "./actions/getWeather.ts";
import { removeCityFlow } from "./actions/removeCity.ts";
import { setDefaultCityFlow } from "./actions/setDefaultCity.ts";
import { closeInput, InputClosed, pause } from "./presentation/input.ts";
import { defineActions, selectAction } from "./presentation/menu.ts";
import { showWarning } from "./presentation/output.ts";
import { loadConfig } from "./storage/configStorage.ts";
import type { Config } from "./types/Config.ts";
import { unitSymbol } from "./utils/format.ts";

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
