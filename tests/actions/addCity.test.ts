import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { resetReadline } from "../helpers/flows.ts";
import {
  createTempConfigDir,
  type TempConfigDir,
} from "../helpers/configDir.ts";
import {
  jsonResponse,
  mockFetch,
  type FetchSpy,
} from "../helpers/fetch.ts";
import {
  captureConsole,
  captureStdout,
  type ConsoleCapture,
  type StdoutCapture,
} from "../helpers/io.ts";
import {
  buenosAires,
  madrid,
  makeConfig,
  makeGeocodingResponse,
  makeGeocodingResult,
  ottawa,
} from "../helpers/fixtures.ts";

const { addCityFlow } = await import("../../src/actions/addCity.ts");

let consoleCapture: ConsoleCapture;
let stdout: StdoutCapture;
let tempConfig: TempConfigDir;
let fetchSpy: FetchSpy | null = null;

function mockSearch(results: unknown[]): void {
  fetchSpy = mockFetch(() => jsonResponse(makeGeocodingResponse(results)));
}

beforeEach(async () => {
  resetReadline();
  consoleCapture = captureConsole();
  stdout = captureStdout();
  tempConfig = await createTempConfigDir();
});

afterEach(async () => {
  fetchSpy?.mockRestore();
  fetchSpy = null;
  consoleCapture.restore();
  stdout.restore();
  await tempConfig.cleanup();
});

describe("addCityFlow", () => {
  test("no hace nada si el nombre está vacío", async () => {
    resetReadline("");
    const config = makeConfig();

    const result = await addCityFlow(config);

    expect(result).toBe(config);
    expect(fetchSpy).toBeNull();
    expect(stdout.output).toContain("Nombre de la ciudad");
  });

  test("no hace nada si el usuario escribe 0", async () => {
    resetReadline("0");
    const config = makeConfig();

    const result = await addCityFlow(config);

    expect(result).toBe(config);
    expect(fetchSpy).toBeNull();
  });

  test("muestra error de red al buscar y no guarda nada", async () => {
    resetReadline("Madrid");
    fetchSpy = mockFetch(() => {
      throw new TypeError("fetch failed");
    });
    const config = makeConfig();

    const result = await addCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain(
      "No se pudo conectar con el servicio del clima.",
    );
    expect(await tempConfig.readSaved()).toBeNull();
  });

  test("muestra error si la búsqueda no devuelve ciudades", async () => {
    resetReadline("Atlantis");
    fetchSpy = mockFetch(() => jsonResponse(makeGeocodingResponse([])));
    const config = makeConfig();

    const result = await addCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain(
      "No se encontró la ciudad «Atlantis».",
    );
  });

  test("agrega una única coincidencia tras confirmar y la guarda", async () => {
    resetReadline("Madrid", "s");
    mockSearch([makeGeocodingResult()]);
    const config = makeConfig();

    const result = await addCityFlow(config);

    expect(result.cities).toEqual([madrid]);
    expect(result.defaultCityId).toBe(madrid.id);
    expect(config.cities).toEqual([]);
    expect(consoleCapture.output).toContain("Encontrada: Madrid, España");
    expect(consoleCapture.output).toContain(
      `Coordenadas: ${madrid.latitude}, ${madrid.longitude}`,
    );
    expect(consoleCapture.output).toContain(
      "Madrid se agregó a tu lista.",
    );
    expect(consoleCapture.output).toContain(
      "También se estableció como ciudad default.",
    );
    expect(await tempConfig.readSaved()).toEqual(result);
  });

  test("no cambia el default si ya existía una ciudad default", async () => {
    resetReadline("Madrid", "s");
    mockSearch([makeGeocodingResult()]);
    const config = makeConfig({
      cities: [ottawa],
      defaultCityId: ottawa.id,
    });

    const result = await addCityFlow(config);

    expect(result.cities).toEqual([ottawa, madrid]);
    expect(result.defaultCityId).toBe(ottawa.id);
    expect(consoleCapture.output).not.toContain(
      "También se estableció como ciudad default.",
    );
  });

  test("no agrega la ciudad si el usuario no confirma", async () => {
    resetReadline("Madrid", "n");
    mockSearch([makeGeocodingResult()]);
    const config = makeConfig();

    const result = await addCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain("No se agregó la ciudad.");
    expect(await tempConfig.readSaved()).toBeNull();
  });

  test("acepta otras respuestas afirmativas como 'Sí'", async () => {
    resetReadline("Madrid", "Sí");
    mockSearch([makeGeocodingResult()]);

    const result = await addCityFlow(makeConfig());

    expect(result.cities).toEqual([madrid]);
  });

  test("no duplica una ciudad ya guardada por id", async () => {
    resetReadline("Madrid");
    mockSearch([makeGeocodingResult()]);
    const config = makeConfig({
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    const result = await addCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain(
      "Madrid, España ya está en tu lista.",
    );
    expect(await tempConfig.readSaved()).toBeNull();
  });

  test("no duplica una ciudad ya guardada por coordenadas", async () => {
    resetReadline("Madrid");
    mockSearch([makeGeocodingResult({ id: 999, name: "Madrid (copia)" })]);
    const config = makeConfig({
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    const result = await addCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain("ya está en tu lista.");
  });

  test("permite elegir entre varios resultados y guarda el elegido", async () => {
    resetReadline("America", "2", "s");
    mockSearch([
      makeGeocodingResult(),
      makeGeocodingResult({ ...ottawa }),
      makeGeocodingResult({ ...buenosAires }),
    ]);
    const config = makeConfig();

    const result = await addCityFlow(config);

    expect(result.cities).toEqual([ottawa]);
    expect(result.defaultCityId).toBe(ottawa.id);
    expect(consoleCapture.output).toContain("Se encontraron varias ciudades:");
    expect(consoleCapture.output).toContain("Madrid, España");
    expect(consoleCapture.output).toContain("Ottawa, Ontario, Canadá");
    expect(consoleCapture.output).toContain("Buenos Aires");
    expect(await tempConfig.readSaved()).toEqual(result);
  });

  test("si se elige 0 entre varios resultados no agrega nada", async () => {
    resetReadline("America", "0");
    mockSearch([
      makeGeocodingResult({ ...ottawa }),
      makeGeocodingResult({ ...buenosAires }),
    ]);
    const config = makeConfig();

    const result = await addCityFlow(config);

    expect(result).toBe(config);
    expect(await tempConfig.readSaved()).toBeNull();
  });

  test("si se elige un número inválido entre varios resultados no agrega nada", async () => {
    resetReadline("America", "9");
    mockSearch([
      makeGeocodingResult({ ...ottawa }),
      makeGeocodingResult({ ...buenosAires }),
    ]);
    const config = makeConfig();

    const result = await addCityFlow(config);

    expect(result).toBe(config);
    expect(consoleCapture.output).toContain("Número inválido.");
    expect(await tempConfig.readSaved()).toBeNull();
  });
});
