import { createInterface } from "node:readline";

import type { City } from "../types/City.ts";
import { color } from "../utils/colors.ts";
import { showError } from "./output.ts";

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

export async function pause(): Promise<void> {
  await ask("  Presiona Enter para continuar...");
}
