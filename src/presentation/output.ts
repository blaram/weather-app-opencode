import type { City } from "../types/City.ts";
import type { Config } from "../types/Config.ts";
import { color } from "../utils/colors.ts";
import { cityLabel } from "../utils/format.ts";

export function renderCityList(config: Config): string {
  return config.cities
    .map((city, index) => {
      const marker = city.id === config.defaultCityId ? " (default)" : "";
      return `  ${color.cyan(`${index + 1}.`)} ${cityLabel(city)}${marker}`;
    })
    .join("\n");
}

export function renderCityOptions(cities: City[]): string {
  const labels = cities.map((city) => cityLabel(city));
  const counts = new Map<string, number>();

  for (const label of labels) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  return cities
    .map((city, index) => {
      const label = cityLabel(city);
      const detail =
        (counts.get(label) ?? 0) > 1
          ? ` (${city.latitude}, ${city.longitude})`
          : "";
      return `  ${color.cyan(`${index + 1}.`)} ${label}${detail}`;
    })
    .join("\n");
}

export function showError(message: string): void {
  console.log(`\n  ${color.red(`✖ ${message}`)}`);
}

export function showWarning(message: string): void {
  console.log(`\n  ${color.yellow(`Aviso: ${message}`)}`);
}

export function showSuccess(message: string): void {
  console.log(`\n  ${color.green(`✔ ${message}`)}`);
}
