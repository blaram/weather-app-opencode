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
import {
  madrid,
  makeConfig,
  buenosAires,
  ottawa,
} from "../helpers/fixtures.ts";

const { removeCityFlow } = await import("../../src/actions/removeCity.ts");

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

describe("removeCityFlow", () => {
  test("avisa cuando no hay ciudades guardadas", async () => {
    const config = makeConfig();

    const result = await removeCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain(
      "No tienes ciudades guardadas. Usa la opción 3 para agregar una.",
    );
  });

  test("muestra la lista y cancela con 0", async () => {
    resetReadline("0");
    const config = makeConfig({
      cities: [madrid, ottawa],
      defaultCityId: madrid.id,
    });

    const result = await removeCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain("Ciudades guardadas:");
    expect(consoleCapture.output).toContain("Madrid, España (default)");
    expect(consoleCapture.output).toContain("Ottawa, Ontario, Canadá");
    expect(await tempConfig.readSaved()).toBeNull();
  });

  test("muestra error con un número inválido", async () => {
    resetReadline("9");
    const config = makeConfig({ cities: [madrid], defaultCityId: madrid.id });

    const result = await removeCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain("Número inválido.");
    expect(await tempConfig.readSaved()).toBeNull();
  });

  test("no elimina la ciudad si el usuario no confirma", async () => {
    resetReadline("1", "n");
    const config = makeConfig({ cities: [madrid], defaultCityId: madrid.id });

    const result = await removeCityFlow(config);

    expect(result).toBe(config);
    expect(stdout.output).toContain("¿Eliminar Madrid, España? (s/n):");
    expect(consoleCapture.output).toContain("No se eliminó la ciudad.");
    expect(await tempConfig.readSaved()).toBeNull();
  });

  test("elimina una ciudad que no es la default y la persiste", async () => {
    resetReadline("2", "s");
    const config = makeConfig({
      cities: [madrid, ottawa],
      defaultCityId: madrid.id,
    });

    const result = await removeCityFlow(config);

    expect(result.cities).toEqual([madrid]);
    expect(result.defaultCityId).toBe(madrid.id);
    expect(consoleCapture.output).toContain(
      "Ottawa se eliminó de tu lista.",
    );
    expect(consoleCapture.output).not.toContain(
      "No tienes una ciudad default.",
    );
    expect(await tempConfig.readSaved()).toEqual(result);
  });

  test("al eliminar la ciudad default limpia el default y avisa", async () => {
    resetReadline("1", "s");
    const config = makeConfig({
      cities: [madrid, ottawa, buenosAires],
      defaultCityId: madrid.id,
    });

    const result = await removeCityFlow(config);

    expect(result.cities).toEqual([ottawa, buenosAires]);
    expect(result.defaultCityId).toBeNull();
    expect(consoleCapture.output).toContain(
      "Madrid se eliminó de tu lista.",
    );
    expect(consoleCapture.output).toContain(
      "No tienes una ciudad default. Usa la opción 5 para establecer una.",
    );
    expect(await tempConfig.readSaved()).toEqual(result);
  });

  test("acepta 'y' como confirmación", async () => {
    resetReadline("1", "y");
    const config = makeConfig({
      cities: [madrid, ottawa],
      defaultCityId: ottawa.id,
    });

    const result = await removeCityFlow(config);

    expect(result.cities).toEqual([ottawa]);
  });
});
