import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { resetReadline } from "../helpers/flows.ts";
import {
  createTempConfigDir,
  type TempConfigDir,
} from "../helpers/configDir.ts";
import {
  captureConsole,
  captureStdout,
  type ConsoleCapture,
  type StdoutCapture,
} from "../helpers/io.ts";
import { makeConfig } from "../helpers/fixtures.ts";

const { settingsFlow } = await import(
  "../../src/actions/changeSettings.ts"
);

let consoleCapture: ConsoleCapture;
let stdout: StdoutCapture;
let tempConfig: TempConfigDir;

beforeEach(async () => {
  resetReadline();
  consoleCapture = captureConsole();
  stdout = captureStdout();
  tempConfig = await createTempConfigDir();
});

afterEach(async () => {
  consoleCapture.restore();
  stdout.restore();
  await tempConfig.cleanup();
});

describe("settingsFlow", () => {
  test("muestra la unidad actual y las opciones", async () => {
    resetReadline("0");
    const config = makeConfig({ unit: "celsius" });

    const result = await settingsFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain("Unidad actual: °C");
    expect(consoleCapture.output).toContain("1. Celsius (°C)");
    expect(consoleCapture.output).toContain("2. Fahrenheit (°F)");
    expect(consoleCapture.output).toContain("0. Volver");
    expect(stdout.output).toContain("Selecciona una opción");
    expect(await tempConfig.readSaved()).toBeNull();
  });

  test("cancela con línea vacía sin cambiar nada", async () => {
    resetReadline("");
    const config = makeConfig({ unit: "fahrenheit" });

    const result = await settingsFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain("Unidad actual: °F");
    expect(await tempConfig.readSaved()).toBeNull();
  });

  test("cambia de fahrenheit a celsius y lo persiste", async () => {
    resetReadline("1");
    const config = makeConfig({ unit: "fahrenheit" });

    const result = await settingsFlow(config);

    expect(result.unit).toBe("celsius");
    expect(config.unit).toBe("fahrenheit");
    expect(consoleCapture.output).toContain("Unidad actualizada a °C.");
    expect(await tempConfig.readSaved()).toEqual(result);
  });

  test("cambia de celsius a fahrenheit y lo persiste", async () => {
    resetReadline("2");
    const config = makeConfig({ unit: "celsius" });

    const result = await settingsFlow(config);

    expect(result.unit).toBe("fahrenheit");
    expect(consoleCapture.output).toContain("Unidad actualizada a °F.");
    expect(await tempConfig.readSaved()).toEqual(result);
  });

  test.each(["3", "abc"])(
    "muestra error con la opción inválida %p",
    async (option) => {
      resetReadline(option);
      const config = makeConfig({ unit: "celsius" });

      const result = await settingsFlow(config);

      expect(result).toBe(config);
      expect(consoleCapture.output).toContain("Opción inválida.");
      expect(await tempConfig.readSaved()).toBeNull();
    },
  );
});
