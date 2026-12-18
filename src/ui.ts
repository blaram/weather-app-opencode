import { createInterface } from "node:readline";

import { color } from "./colors.ts";
import type { City, Config, Unit } from "./config.ts";
import type { ForecastDay } from "./weather.ts";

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

export type CityResult<T> =
  | { city: City; ok: true; value: T }
  | { city: City; ok: false; error: unknown };

export async function forEachCity<T>(
  cities: City[],
  noun: string,
  task: (city: City) => Promise<T>,
): Promise<CityResult<T>[]> {
  const total = cities.length;
  let completed = 0;
  const spinner = startSpinner(`Consultando el ${noun} de ${total} ciudad(es)...`);

  const settled = await Promise.allSettled(
    cities.map((city) =>
      task(city).finally(() => {
        completed += 1;
        spinner.update(
          `Consultando el ${noun} de ${total} ciudad(es)... (${completed}/${total})`,
        );
      }),
    ),
  );

  spinner.stop();

  return settled.map((result, index) => {
    const city = cities[index] as City;

    if (result.status === "fulfilled") {
      return { city, ok: true as const, value: result.value };
    }

    return { city, ok: false as const, error: result.reason };
  });
}

export function renderForecastMenu(config: Config): string {
  return [
    "\n  Pronóstico de 7 días",
    "  1. Ciudad default",
    `  2. Todas las ciudades (${config.cities.length})`,
    "  0. Volver",
  ].join("\n");
}

function weatherDescription(code: number): string {
  if (code === 0) return "Despejado";
  if (code === 1) return "Mayormente despejado";
  if (code === 2) return "Parcialmente nublado";
  if (code === 3) return "Nublado";
  if (code === 45 || code === 48) return "Niebla";
  if (code === 51 || code === 53 || code === 55) return "Llovizna";
  if (code === 56 || code === 57) return "Llovizna helada";
  if (code === 61) return "Lluvia ligera";
  if (code === 63) return "Lluvia moderada";
  if (code === 65) return "Lluvia intensa";
  if (code === 66 || code === 67) return "Lluvia helada";
  if (code === 71) return "Nieve ligera";
  if (code === 73) return "Nieve moderada";
  if (code === 75) return "Nieve intensa";
  if (code === 77) return "Granizo fino";
  if (code === 80) return "Chubascos ligeros";
  if (code === 81) return "Chubascos moderados";
  if (code === 82) return "Chubascos intensos";
  if (code === 85) return "Chubascos de nieve";
  if (code === 86) return "Nieve intensa";
  if (code === 95) return "Tormenta";
  if (code === 96 || code === 99) return "Tormenta con granizo";
  return "Condición desconocida";
}

function formatDayLabel(date: string, index: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
  const weekday = new Intl.DateTimeFormat("es-ES", {
    weekday: "short",
    timeZone: "UTC",
  }).format(utcDate);
  const monthLabel = new Intl.DateTimeFormat("es-ES", {
    month: "short",
    timeZone: "UTC",
  }).format(utcDate);
  const dayNumber = String(day ?? "").padStart(2, "0");
  const label = `${weekday} ${dayNumber} ${monthLabel}`;

  if (index === 0) return `Hoy    ${label}`;
  if (index === 1) return `Mañana ${label}`;
  return `       ${label}`;
}

function pad(text: string, width: number): string {
  return text.length >= width ? text : `${text}${" ".repeat(width - text.length)}`;
}

export function renderForecast(
  city: City,
  days: ForecastDay[],
  unit: Unit,
): string {
  const header = `  ${cityLabel(city)} — Pronóstico de 7 días`;
  const columns = `  ${pad("Día", 20)}  ${pad("Clima", 22)}  ${pad("Mín / Máx", 15)}  Lluvia`;
  const rows = days.map((day, index) => {
    const minMax = `${formatTemperature(day.min, unit)} / ${formatTemperature(day.max, unit)}`;
    const rain =
      day.precipitationProbabilityMax === null
        ? "—"
        : `${Math.round(day.precipitationProbabilityMax)} %`;

    return `  ${pad(formatDayLabel(day.date, index), 20)}  ${pad(weatherDescription(day.weatherCode), 22)}  ${pad(minMax, 15)}  ${rain}`;
  });

  return [header, "", columns, ...rows].join("\n");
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
