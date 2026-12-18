import type { Config, Unit } from "../types/Config.ts";
import { ask } from "../presentation/input.ts";
import { showError, showSuccess } from "../presentation/output.ts";
import { setUnit } from "../storage/settingsStorage.ts";
import { unitSymbol } from "../utils/format.ts";
import { persist } from "./persist.ts";

export async function settingsFlow(config: Config): Promise<Config> {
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
