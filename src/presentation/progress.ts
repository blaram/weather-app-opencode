import type { City } from "../types/City.ts";
import { color } from "../utils/colors.ts";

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
