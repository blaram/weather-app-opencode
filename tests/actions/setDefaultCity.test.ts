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
import { madrid, makeConfig, ottawa } from "../helpers/fixtures.ts";

const { setDefaultCityFlow } = await import(
  "../../src/actions/setDefaultCity.ts"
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

describe("setDefaultCityFlow", () => {
  test("avisa cuando no hay ciudades guardadas", async () => {
    const config = makeConfig();

    const result = await setDefaultCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain(
      "No tienes ciudades guardadas. Usa la opción 3 para agregar una.",
    );
  });

  test("cancela con 0 sin persistir cambios", async () => {
    resetReadline("0");
    const config = makeConfig({
      cities: [madrid, ottawa],
      defaultCityId: madrid.id,
    });

    const result = await setDefaultCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain("Ciudades guardadas:");
    expect(await tempConfig.readSaved()).toBeNull();
  });

  test("muestra error con un número inválido", async () => {
    resetReadline("3");
    const config = makeConfig({ cities: [madrid], defaultCityId: madrid.id });

    const result = await setDefaultCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain("Número inválido.");
  });

  test("cambia la ciudad default y la persiste", async () => {
    resetReadline("2");
    const config = makeConfig({
      cities: [madrid, ottawa],
      defaultCityId: madrid.id,
    });

    const result = await setDefaultCityFlow(config);

    expect(result.defaultCityId).toBe(ottawa.id);
    expect(config.defaultCityId).toBe(madrid.id);
    expect(consoleCapture.output).toContain(
      "Ottawa es ahora tu ciudad default.",
    );
    expect(await tempConfig.readSaved()).toEqual(result);
  });

  test("establece el default cuando no había uno", async () => {
    resetReadline("1");
    const config = makeConfig({
      cities: [madrid, ottawa],
      defaultCityId: null,
    });

    const result = await setDefaultCityFlow(config);

    expect(result.defaultCityId).toBe(madrid.id);
    expect(await tempConfig.readSaved()).toEqual(result);
  });
});
