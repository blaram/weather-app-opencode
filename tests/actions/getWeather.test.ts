import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  showAllWeather,
  showDefaultWeather,
} from "../../src/actions/getWeather.ts";
import {
  jsonResponse,
  mockFetch,
  type FetchSpy,
} from "../helpers/fetch.ts";
import {
  captureConsole,
  type ConsoleCapture,
} from "../helpers/io.ts";
import {
  buenosAires,
  madrid,
  makeConfig,
  ottawa,
} from "../helpers/fixtures.ts";

let consoleCapture: ConsoleCapture;
let fetchSpy: FetchSpy | null = null;

beforeEach(() => {
  consoleCapture = captureConsole();
});

afterEach(() => {
  fetchSpy?.mockRestore();
  fetchSpy = null;
  consoleCapture.restore();
});

function lastUrl(): URL {
  const call = fetchSpy?.mock.calls.at(-1);
  const input = call?.[0];
  return input instanceof URL ? input : new URL(String(input));
}

describe("showDefaultWeather", () => {
  test("avisa si no hay ciudad default", async () => {
    await showDefaultWeather(makeConfig({ cities: [madrid] }));

    expect(consoleCapture.output).toContain(
      "No hay una ciudad default. Usa la opción 3 para agregar una.",
    );
    expect(fetchSpy).toBeNull();
  });

  test("avisa si el default no está entre las ciudades guardadas", async () => {
    await showDefaultWeather(
      makeConfig({ cities: [madrid], defaultCityId: 999 }),
    );

    expect(consoleCapture.output).toContain("No hay una ciudad default.");
    expect(fetchSpy).toBeNull();
  });

  test("muestra la temperatura de la ciudad default en celsius", async () => {
    fetchSpy = mockFetch(() =>
      jsonResponse({ current: { temperature_2m: 21.5 } }),
    );
    const config = makeConfig({
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    await showDefaultWeather(config);

    expect(consoleCapture.output).toContain("Madrid, España — 21.5 °C");
    expect(consoleCapture.output).toContain(
      "Consultando el clima de Madrid...",
    );
    const url = lastUrl();
    expect(url.searchParams.get("latitude")).toBe(String(madrid.latitude));
    expect(url.searchParams.get("longitude")).toBe(String(madrid.longitude));
    expect(url.searchParams.has("temperature_unit")).toBe(false);
  });

  test("solicita y muestra la temperatura en fahrenheit", async () => {
    fetchSpy = mockFetch(() =>
      jsonResponse({ current: { temperature_2m: 70.7 } }),
    );
    const config = makeConfig({
      unit: "fahrenheit",
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    await showDefaultWeather(config);

    expect(consoleCapture.output).toContain("Madrid, España — 70.7 °F");
    expect(lastUrl().searchParams.get("temperature_unit")).toBe("fahrenheit");
  });

  test("muestra el error si falla la consulta del clima", async () => {
    fetchSpy = mockFetch(() => {
      throw new TypeError("fetch failed");
    });
    const config = makeConfig({
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    await showDefaultWeather(config);

    expect(consoleCapture.output).toContain(
      "✖ No se pudo conectar con el servicio del clima. Revisa tu conexión a internet.",
    );
  });
});

describe("showAllWeather", () => {
  test("avisa si no hay ciudades guardadas", async () => {
    await showAllWeather(makeConfig());

    expect(consoleCapture.output).toContain(
      "No tienes ciudades guardadas. Usa la opción 3 para agregar una.",
    );
    expect(fetchSpy).toBeNull();
  });

  test("muestra resultados mixtos en orden, marca el default y reporta errores", async () => {
    fetchSpy = mockFetch((url) => {
      const latitude = url.searchParams.get("latitude");

      if (latitude === String(ottawa.latitude)) {
        throw new TypeError("fetch failed");
      }
      if (latitude === String(madrid.latitude)) {
        return jsonResponse({ current: { temperature_2m: 68 } });
      }
      if (latitude === String(buenosAires.latitude)) {
        return jsonResponse({ current: { temperature_2m: 77.9 } });
      }
      return jsonResponse({}, 404);
    });
    const config = makeConfig({
      unit: "fahrenheit",
      cities: [madrid, ottawa, buenosAires],
      defaultCityId: ottawa.id,
    });

    await showAllWeather(config);

    const output = consoleCapture.output;
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(output).toContain("Consultando el clima de 3 ciudad(es)...");
    expect(output).toContain("Madrid, España — 68 °F");
    expect(output).toContain(
      "Ottawa, Ontario, Canadá (default) — Error: No se pudo conectar con el servicio del clima.",
    );
    expect(output).toContain(
      "Buenos Aires, Ciudad Autónoma de Buenos Aires, Argentina — 77.9 °F",
    );
    expect(output.indexOf("Madrid, España")).toBeLessThan(
      output.indexOf("Ottawa, Ontario, Canadá"),
    );
    expect(output.indexOf("Ottawa, Ontario, Canadá")).toBeLessThan(
      output.indexOf("Buenos Aires"),
    );

    for (const call of fetchSpy.mock.calls) {
      const input = call[0];
      const url = input instanceof URL ? input : new URL(String(input));
      expect(url.searchParams.get("temperature_unit")).toBe("fahrenheit");
      expect(url.searchParams.has("current")).toBe(true);
    }
  });

  test("no marca ninguna ciudad como default si no hay default", async () => {
    fetchSpy = mockFetch(() =>
      jsonResponse({ current: { temperature_2m: 10 } }),
    );
    const config = makeConfig({
      cities: [madrid, ottawa],
      defaultCityId: null,
    });

    await showAllWeather(config);

    expect(consoleCapture.output).toContain("Madrid, España — 10 °C");
    expect(consoleCapture.output).toContain(
      "Ottawa, Ontario, Canadá — 10 °C",
    );
    expect(consoleCapture.output).not.toContain("(default)");
  });

  test("muestra el error si el servicio responde con error HTTP", async () => {
    fetchSpy = mockFetch(() => jsonResponse({ error: true }, 500));
    const config = makeConfig({
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    await showAllWeather(config);

    expect(consoleCapture.output).toContain(
      "El servicio del clima respondió con un error (HTTP 500). Intenta de nuevo más tarde.",
    );
  });
});
