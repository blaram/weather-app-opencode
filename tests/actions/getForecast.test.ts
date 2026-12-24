import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { resetReadline } from "../helpers/flows.ts";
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
  madrid,
  makeConfig,
  makeForecastDays,
  makeForecastResponse,
  ottawa,
} from "../helpers/fixtures.ts";

const { forecastFlow } = await import("../../src/actions/getForecast.ts");

let consoleCapture: ConsoleCapture;
let stdout: StdoutCapture;
let fetchSpy: FetchSpy | null = null;

beforeEach(() => {
  resetReadline();
  consoleCapture = captureConsole();
  stdout = captureStdout();
});

afterEach(() => {
  fetchSpy?.mockRestore();
  fetchSpy = null;
  consoleCapture.restore();
  stdout.restore();
});

function mockForecast(days = makeForecastDays(7)): void {
  fetchSpy = mockFetch(() => jsonResponse(makeForecastResponse(days)));
}

function forecastUrl(): URL {
  const call = fetchSpy?.mock.calls.at(-1);
  const input = call?.[0];
  return input instanceof URL ? input : new URL(String(input));
}

describe("forecastFlow", () => {
  test("muestra el submenú y vuelve con 0 sin consultar la API", async () => {
    resetReadline("0");
    const config = makeConfig({ cities: [madrid], defaultCityId: madrid.id });

    await forecastFlow(config);

    expect(consoleCapture.output).toContain("Pronóstico de 7 días");
    expect(consoleCapture.output).toContain("1. Ciudad default");
    expect(consoleCapture.output).toContain("2. Todas las ciudades (1)");
    expect(consoleCapture.output).toContain("0. Volver");
    expect(stdout.output).toContain("Selecciona una opción");
    expect(fetchSpy).toBeNull();
  });

  test("vuelve con línea vacía sin consultar la API", async () => {
    resetReadline("");

    await forecastFlow(makeConfig({ cities: [madrid], defaultCityId: madrid.id }));

    expect(fetchSpy).toBeNull();
  });

  test("muestra error con opción inválida y no consulta la API", async () => {
    resetReadline("5");

    await forecastFlow(makeConfig({ cities: [madrid], defaultCityId: madrid.id }));

    expect(consoleCapture.output).toContain("Opción inválida.");
    expect(fetchSpy).toBeNull();
  });

  test("opción 1 avisa si no hay ciudad default", async () => {
    resetReadline("1");

    await forecastFlow(makeConfig({ cities: [madrid], defaultCityId: null }));

    expect(consoleCapture.output).toContain(
      "No hay una ciudad default. Usa la opción 3 para agregar una.",
    );
    expect(fetchSpy).toBeNull();
  });

  test("opción 1 consulta y muestra el pronóstico de la ciudad default", async () => {
    resetReadline("1");
    mockForecast();
    const config = makeConfig({
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    await forecastFlow(config);

    const url = forecastUrl();
    expect(url.searchParams.get("latitude")).toBe(String(madrid.latitude));
    expect(url.searchParams.get("longitude")).toBe(String(madrid.longitude));
    expect(url.searchParams.get("forecast_days")).toBe("7");
    expect(url.searchParams.has("temperature_unit")).toBe(false);

    const output = consoleCapture.output;
    expect(output).toContain("Consultando el pronóstico de Madrid...");
    expect(output).toContain("Madrid, España — Pronóstico de 7 días");
    expect(output).toContain("Hoy    ");
    expect(output).toContain("Mañana ");
    expect(output).toContain("1 °C / 10 °C");
    expect(output).toContain("Despejado");
  });

  test("opción 1 usa fahrenheit cuando la configuración lo indica", async () => {
    resetReadline("1");
    mockForecast();
    const config = makeConfig({
      unit: "fahrenheit",
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    await forecastFlow(config);

    expect(forecastUrl().searchParams.get("temperature_unit")).toBe(
      "fahrenheit",
    );
    expect(consoleCapture.output).toContain("°F");
  });

  test("opción 1 muestra el error de red sin lanzar excepción", async () => {
    resetReadline("1");
    fetchSpy = mockFetch(() => {
      throw new TypeError("fetch failed");
    });
    const config = makeConfig({
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    await forecastFlow(config);

    expect(consoleCapture.output).toContain(
      "✖ No se pudo conectar con el servicio del clima.",
    );
  });

  test("opción 1 muestra error si el pronóstico no es válido", async () => {
    resetReadline("1");
    fetchSpy = mockFetch(() => jsonResponse({ daily: {} }));
    const config = makeConfig({
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    await forecastFlow(config);

    expect(consoleCapture.output).toContain(
      "El servicio del clima no devolvió un pronóstico válido.",
    );
  });

  test("opción 2 avisa si no hay ciudades guardadas", async () => {
    resetReadline("2");

    await forecastFlow(makeConfig());

    expect(consoleCapture.output).toContain(
      "No tienes ciudades guardadas. Usa la opción 3 para agregar una.",
    );
    expect(fetchSpy).toBeNull();
  });

  test("opción 2 muestra pronósticos correctos y errores de todas las ciudades", async () => {
    resetReadline("2");
    const days = makeForecastDays(7);
    fetchSpy = mockFetch((url) => {
      const latitude = url.searchParams.get("latitude");
      if (latitude === String(ottawa.latitude)) {
        throw new TypeError("fetch failed");
      }
      return jsonResponse(makeForecastResponse(days));
    });
    const config = makeConfig({
      cities: [madrid, ottawa],
      defaultCityId: madrid.id,
    });

    await forecastFlow(config);

    const output = consoleCapture.output;
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(output).toContain("Consultando el pronóstico de 2 ciudad(es)...");
    expect(output).toContain("Madrid, España — Pronóstico de 7 días");
    expect(output).toContain("Ottawa, Ontario, Canadá");
    expect(output).toContain(
      "✖ No se pudo conectar con el servicio del clima.",
    );
    expect(output.indexOf("Madrid, España — Pronóstico de 7 días")).toBeLessThan(
      output.indexOf("Ottawa, Ontario, Canadá"),
    );
  });
});
