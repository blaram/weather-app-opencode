import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  captureConsole,
  captureStdout,
  type ConsoleCapture,
  type StdoutCapture,
} from "../helpers/io.ts";
import { input, readlineState, resetReadline } from "../helpers/flows.ts";
import { madrid, ottawa } from "../helpers/fixtures.ts";

let stdout: StdoutCapture;
let consoleCapture: ConsoleCapture;

beforeEach(() => {
  resetReadline();
  stdout = captureStdout();
  consoleCapture = captureConsole();
});

afterEach(() => {
  stdout.restore();
  consoleCapture.restore();
});

describe("ask", () => {
  test("muestra la pregunta y devuelve la línea sin espacios", async () => {
    resetReadline("  Madrid  ");

    const answer = await input.ask("  Ciudad: ");

    expect(answer).toBe("Madrid");
    expect(stdout.output).toContain("  Ciudad: ");
  });

  test("devuelve cadena vacía si el usuario pulsa Enter", async () => {
    resetReadline("");

    expect(await input.ask("  Ciudad: ")).toBe("");
  });

  test("lanza InputClosed cuando se cierra la entrada", async () => {
    resetReadline();

    await expect(input.ask("  Ciudad: ")).rejects.toBeInstanceOf(
      input.InputClosed,
    );
  });
});

describe("confirm", () => {
  test.each([
    ["s", true],
    ["S", true],
    ["si", true],
    ["sí", true],
    ["Si", true],
    ["y", true],
    ["Y", true],
    ["n", false],
    ["no", false],
    ["", false],
    ["quizás", false],
  ])("interpreta %p como %p", async (answer, expected) => {
    resetReadline(`  ${answer}  `);

    expect(await input.confirm("  ¿Continuar? (s/n): ")).toBe(expected);
    expect(stdout.output).toContain("  ¿Continuar? (s/n): ");
  });
});

describe("selectCity", () => {
  const cities = [madrid, ottawa];

  test("devuelve null con 0 o cadena vacía", async () => {
    resetReadline("0", "");
    expect(await input.selectCity(cities)).toBeNull();
    expect(await input.selectCity(cities)).toBeNull();
  });

  test("devuelve la ciudad por su número de opción", async () => {
    resetReadline("1", "2");

    expect(await input.selectCity(cities)).toEqual(madrid);
    expect(await input.selectCity(cities)).toEqual(ottawa);
  });

  test.each(["3", "-1", "1.5", "abc"])(
    "muestra error y devuelve null con %p",
    async (invalid) => {
      resetReadline(invalid);

      expect(await input.selectCity(cities)).toBeNull();
      expect(consoleCapture.output).toContain("Número inválido.");
    },
  );

  test("usa la pregunta personalizada", async () => {
    resetReadline("1");

    await input.selectCity(cities, "  Elige: ");

    expect(stdout.output).toContain("  Elige: ");
  });

  test("propaga InputClosed al cerrarse la entrada", async () => {
    resetReadline();

    await expect(input.selectCity(cities)).rejects.toBeInstanceOf(
      input.InputClosed,
    );
  });
});

describe("pause", () => {
  test("pide Enter y consume la línea", async () => {
    resetReadline("");

    await input.pause();

    expect(stdout.output).toContain("  Presiona Enter para continuar...");
  });

  test("propaga InputClosed si no hay entrada", async () => {
    resetReadline();

    await expect(input.pause()).rejects.toBeInstanceOf(input.InputClosed);
  });
});

describe("closeInput", () => {
  test("cierra la interfaz de readline", () => {
    input.closeInput();

    expect(readlineState.closed).toBe(true);
  });
});
