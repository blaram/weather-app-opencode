import { createInterface } from "node:readline";

import { color } from "./colors.ts";
import type { City, Config, Unit } from "./config.ts";

const MENU_WIDTH = 40;

const readline = createInterface({
  input: process.stdin,
  output: process.stdout,
});

const lines = readline[Symbol.asyncIterator]();

export class InputClosed extends Error {
  override name = "InputClosed";
}

export function closeInput(): void {
  readline.close();
}

export function unitSymbol(unit: Unit): string {
  return unit === "celsius" ? "°C" : "°F";
}

export function formatTemperature(value: number, unit: Unit): string {
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);

  return `${text} ${unitSymbol(unit)}`;
}

export function cityLabel(city: City): string {
  const parts = [city.name];

  if (city.admin1 && city.admin1 !== city.name) {
    parts.push(city.admin1);
  }

  if (city.country) {
    parts.push(city.country);
  }

  return parts.join(", ");
}

export function renderMenu(config: Config): string {
  const line = color.cyan("═".repeat(MENU_WIDTH));
  const title = "WEATHER CLI";
  const leftPadding = Math.floor((MENU_WIDTH - title.length) / 2);
  const rightPadding = MENU_WIDTH - title.length - leftPadding;

  const options = [
    "1. Clima de ciudad default",
    `2. Clima de todas las ciudades (${config.cities.length})`,
    "3. Buscar y agregar ciudad",
    "4. Eliminar ciudad",
    "5. Establecer ciudad default",
    `8. Ajustes (${unitSymbol(config.unit)})`,
    "9. Salir",
  ];

  return [
    line,
    `${" ".repeat(leftPadding)}${color.cyan(title)}${" ".repeat(rightPadding)}`,
    line,
    ...options.map((option) => `  ${color.cyan(option)}`),
    line,
  ].join("\n");
}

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

export async function ask(question: string): Promise<string> {
  process.stdout.write(color.cyan(question));

  const line = await lines.next();
  if (line.done) {
    throw new InputClosed();
  }

  return line.value.trim();
}

export async function confirm(question: string): Promise<boolean> {
  const answer = (await ask(question)).toLowerCase();
  return answer === "s" || answer === "si" || answer === "sí" || answer === "y";
}

export async function selectCity(
  cities: City[],
  question = "  Número de ciudad (0 para volver): ",
): Promise<City | null> {
  const answer = await ask(question);

  if (answer === "" || answer === "0") return null;

  const index = Number(answer);
  if (!Number.isInteger(index) || index < 1 || index > cities.length) {
    showError("Número inválido.");
    return null;
  }

  return cities[index - 1] ?? null;
}

const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

function canAnimate(): boolean {
  return process.stdout.isTTY === true && process.env.TERM !== "dumb";
}

export interface Spinner {
  update(message: string): void;
  stop(): void;
}

export function startSpinner(message: string): Spinner {
  if (!canAnimate()) {
    console.log(`  ${message}`);
    return {
      update() {},
      stop() {},
    };
  }

  let current = message;
  let frame = 0;

  const render = (): void => {
    const glyph = SPINNER_FRAMES[frame % SPINNER_FRAMES.length] ?? "⠋";
    process.stdout.write(`\r\x1b[2K  ${color.cyan(glyph)} ${current}`);
    frame += 1;
  };

  render();
  const timer = setInterval(render, 80);

  return {
    update(nextMessage: string) {
      current = nextMessage;
    },
    stop() {
      clearInterval(timer);
      process.stdout.write("\r\x1b[2K");
    },
  };
}

export async function withSpinner<T>(
  message: string,
  task: () => Promise<T>,
): Promise<T> {
  const spinner = startSpinner(message);

  try {
    return await task();
  } finally {
    spinner.stop();
  }
}

export async function pause(): Promise<void> {
  await ask("  Presiona Enter para continuar...");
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
