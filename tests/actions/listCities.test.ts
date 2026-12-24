import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { input, resetReadline } from "../helpers/flows.ts";
import {
  captureConsole,
  captureStdout,
  type ConsoleCapture,
  type StdoutCapture,
} from "../helpers/io.ts";
import { madrid, makeConfig, ottawa } from "../helpers/fixtures.ts";

const { listSavedCities, pickSavedCity } = await import(
  "../../src/actions/listCities.ts"
);

let consoleCapture: ConsoleCapture;
let stdout: StdoutCapture;

beforeEach(() => {
  resetReadline();
  consoleCapture = captureConsole();
  stdout = captureStdout();
});

afterEach(() => {
  consoleCapture.restore();
  stdout.restore();
});

describe("listSavedCities", () => {
  test("muestra la lista numerada con la ciudad default marcada", () => {
    listSavedCities(
      makeConfig({ cities: [madrid, ottawa], defaultCityId: ottawa.id }),
    );

    const output = consoleCapture.output;
    expect(output).toContain("Ciudades guardadas:");
    expect(output).toContain("Madrid, España");
    expect(output).toContain("Ottawa, Ontario, Canadá (default)");
  });

  test("muestra la cabecera aunque no haya ciudades", () => {
    listSavedCities(makeConfig());

    expect(consoleCapture.output).toContain("Ciudades guardadas:");
  });
});

describe("pickSavedCity", () => {
  test("lista las ciudades y devuelve la seleccionada", async () => {
    resetReadline("2");

    const city = await pickSavedCity(
      makeConfig({ cities: [madrid, ottawa], defaultCityId: madrid.id }),
    );

    expect(city).toEqual(ottawa);
    expect(consoleCapture.output).toContain("Ciudades guardadas:");
    expect(stdout.output).toContain("Número de ciudad");
  });

  test("devuelve null al cancelar con 0", async () => {
    resetReadline("0");

    const city = await pickSavedCity(
      makeConfig({ cities: [madrid, ottawa], defaultCityId: madrid.id }),
    );

    expect(city).toBeNull();
  });

  test("muestra error y devuelve null con un número inválido", async () => {
    resetReadline("9");

    const city = await pickSavedCity(
      makeConfig({ cities: [madrid, ottawa], defaultCityId: madrid.id }),
    );

    expect(city).toBeNull();
    expect(consoleCapture.output).toContain("Número inválido.");
  });

  test("propaga InputClosed al cerrarse la entrada", async () => {
    resetReadline();

    await expect(
      pickSavedCity(makeConfig({ cities: [madrid], defaultCityId: madrid.id })),
    ).rejects.toBeInstanceOf(input.InputClosed);
  });
});
