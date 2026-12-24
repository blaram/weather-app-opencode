import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  forEachCity,
  startSpinner,
  withSpinner,
} from "../../src/presentation/progress.ts";
import {
  captureConsole,
  captureStdout,
  restoreEnv,
  type ConsoleCapture,
  type StdoutCapture,
} from "../helpers/io.ts";
import { buenosAires, madrid, ottawa } from "../helpers/fixtures.ts";

let consoleCapture: ConsoleCapture;
let stdout: StdoutCapture;
let savedTerm: string | undefined;

function setTTY(value: boolean): void {
  if (value) {
    (process.stdout as { isTTY?: boolean }).isTTY = true;
  } else {
    Reflect.deleteProperty(process.stdout, "isTTY");
  }
}

beforeEach(() => {
  savedTerm = process.env.TERM;
  delete process.env.TERM;
  setTTY(false);
  consoleCapture = captureConsole();
  stdout = captureStdout();
});

afterEach(() => {
  restoreEnv("TERM", savedTerm);
  setTTY(false);
  consoleCapture.restore();
  stdout.restore();
});

function enableTTY(term = "xterm-256color"): void {
  setTTY(true);
  process.env.TERM = term;
}

describe("startSpinner sin TTY", () => {
  test("muestra el mensaje una vez y no escribe animación", () => {
    const spinner = startSpinner("Cargando datos...");

    spinner.update("Otro mensaje");
    spinner.stop();

    expect(consoleCapture.logs).toEqual(["  Cargando datos..."]);
    expect(stdout.rawOutput).toBe("");
  });
});

describe("startSpinner en TTY", () => {
  test("dibuja el spinner, actualiza el mensaje y limpia la línea al parar", () => {
    enableTTY();
    const originalSetInterval = globalThis.setInterval;
    const originalClearInterval = globalThis.clearInterval;
    const timer: { tick: (() => void) | null } = { tick: null };
    let clearedWith: unknown = null;

    globalThis.setInterval = ((callback: () => void) => {
      timer.tick = callback;
      return 99 as unknown as ReturnType<typeof setInterval>;
    }) as unknown as typeof setInterval;
    globalThis.clearInterval = ((id: unknown) => {
      clearedWith = id;
      timer.tick = null;
    }) as unknown as typeof clearInterval;

    try {
      const spinner = startSpinner("Cargando...");
      expect(stdout.rawOutput).toContain("Cargando...");
      expect(stdout.rawOutput).toContain("\r\x1b[2K");

      const initialWrites = stdout.writes.length;
      timer.tick?.();
      expect(stdout.writes.length).toBe(initialWrites + 1);

      spinner.update("Actualizado...");
      timer.tick?.();
      expect(stdout.rawOutput).toContain("Actualizado...");

      spinner.stop();
      expect(clearedWith).toBe(99);
      expect(stdout.rawOutput.endsWith("\r\x1b[2K")).toBe(true);

      const writesAfterStop = stdout.writes.length;
      timer.tick?.();
      expect(stdout.writes.length).toBe(writesAfterStop);
    } finally {
      globalThis.setInterval = originalSetInterval;
      globalThis.clearInterval = originalClearInterval;
    }
  });

  test("no anima si TERM=dumb", () => {
    enableTTY("dumb");

    const spinner = startSpinner("Cargando...");
    spinner.stop();

    expect(consoleCapture.logs).toEqual(["  Cargando..."]);
    expect(stdout.rawOutput).toBe("");
  });
});

describe("withSpinner", () => {
  test("devuelve el resultado de la tarea y muestra el mensaje", async () => {
    const value = await withSpinner("Consultando...", async () => 42);

    expect(value).toBe(42);
    expect(consoleCapture.output).toContain("Consultando...");
  });

  test("propaga el error de la tarea y detiene el spinner", async () => {
    enableTTY();
    const originalSetInterval = globalThis.setInterval;
    const originalClearInterval = globalThis.clearInterval;
    let cleared = false;

    globalThis.setInterval = (() =>
      7 as unknown as ReturnType<typeof setInterval>) as unknown as typeof setInterval;
    globalThis.clearInterval = (() => {
      cleared = true;
    }) as unknown as typeof clearInterval;

    try {
      await expect(
        withSpinner("Fallando...", async () => {
          throw new Error("boom");
        }),
      ).rejects.toThrow("boom");

      expect(cleared).toBe(true);
      expect(stdout.rawOutput.endsWith("\r\x1b[2K")).toBe(true);
    } finally {
      globalThis.setInterval = originalSetInterval;
      globalThis.clearInterval = originalClearInterval;
    }
  });
});

describe("forEachCity", () => {
  test("conserva el orden y separa éxitos de errores", async () => {
    const failure = new Error("sin red");
    const cities = [madrid, ottawa, buenosAires];

    const results = await forEachCity(cities, "clima", async (city) => {
      if (city.id === ottawa.id) throw failure;
      return city.name;
    });

    expect(results).toHaveLength(3);
    expect(results[0]).toEqual({ city: madrid, ok: true, value: "Madrid" });
    expect(results[1]).toEqual({ city: ottawa, ok: false, error: failure });
    expect(results[2]).toEqual({
      city: buenosAires,
      ok: true,
      value: "Buenos Aires",
    });
    expect(consoleCapture.output).toContain(
      "Consultando el clima de 3 ciudad(es)...",
    );
  });

  test("devuelve un arreglo vacío sin ciudades", async () => {
    const task = async () => "nunca";

    const results = await forEachCity([], "clima", task);

    expect(results).toEqual([]);
    expect(consoleCapture.output).toContain(
      "Consultando el clima de 0 ciudad(es)...",
    );
  });

  test("en TTY inicia el spinner, reporta progreso parcial y lo detiene", async () => {
    enableTTY();
    const originalSetInterval = globalThis.setInterval;
    const originalClearInterval = globalThis.clearInterval;
    const timer: { tick: (() => void) | null } = { tick: null };
    let cleared = false;

    globalThis.setInterval = ((callback: () => void) => {
      timer.tick = callback;
      return 11 as unknown as ReturnType<typeof setInterval>;
    }) as unknown as typeof setInterval;
    globalThis.clearInterval = (() => {
      cleared = true;
    }) as unknown as typeof clearInterval;

    try {
      let resolveFirst!: (value: string) => void;
      let rejectSecond!: (error: unknown) => void;
      const first = new Promise<string>((resolve) => {
        resolveFirst = resolve;
      });
      const second = new Promise<string>((_resolve, reject) => {
        rejectSecond = reject;
      });

      const cities = [madrid, ottawa];
      const pending = forEachCity(cities, "pronóstico", (city) =>
        city.id === madrid.id ? first : second,
      );

      expect(stdout.output).toContain(
        "Consultando el pronóstico de 2 ciudad(es)...",
      );

      resolveFirst("uno");
      await Bun.sleep(0);
      timer.tick?.();
      expect(stdout.output).toContain("(1/2)");

      rejectSecond(new Error("fallo"));
      const results = await pending;

      expect(cleared).toBe(true);
      expect(results[0]?.ok).toBe(true);
      expect(results[1]?.ok).toBe(false);
      expect(stdout.rawOutput.endsWith("\r\x1b[2K")).toBe(true);
    } finally {
      globalThis.setInterval = originalSetInterval;
      globalThis.clearInterval = originalClearInterval;
    }
  });
});
