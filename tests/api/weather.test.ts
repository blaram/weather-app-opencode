import { afterEach, describe, expect, test } from "bun:test";

import { WeatherError } from "../../src/api/http.ts";
import { getForecast, getTemperature } from "../../src/api/weather.ts";
import {
  jsonResponse,
  mockFetch,
  textResponse,
  type FetchSpy,
} from "../helpers/fetch.ts";
import {
  madrid,
  makeForecastDay,
  makeForecastDays,
  makeForecastResponse,
} from "../helpers/fixtures.ts";

let fetchSpy: FetchSpy | null = null;

afterEach(() => {
  fetchSpy?.mockRestore();
  fetchSpy = null;
});

function lastUrl(): URL {
  const call = fetchSpy?.mock.calls.at(-1);
  const input = call?.[0];
  return input instanceof URL ? input : new URL(String(input));
}

describe("getTemperature", () => {
  test("devuelve la temperatura actual en celsius", async () => {
    fetchSpy = mockFetch(() =>
      jsonResponse({ current: { temperature_2m: 21.5 } }),
    );

    const temperature = await getTemperature(madrid, "celsius");

    expect(temperature).toBe(21.5);
    const url = lastUrl();
    expect(url.origin).toBe("https://api.open-meteo.com");
    expect(url.pathname).toBe("/v1/forecast");
    expect(url.searchParams.get("latitude")).toBe(String(madrid.latitude));
    expect(url.searchParams.get("longitude")).toBe(String(madrid.longitude));
    expect(url.searchParams.get("current")).toBe("temperature_2m");
    expect(url.searchParams.has("temperature_unit")).toBe(false);
  });

  test("solicita fahrenheit cuando la unidad es fahrenheit", async () => {
    fetchSpy = mockFetch(() =>
      jsonResponse({ current: { temperature_2m: 68 } }),
    );

    const temperature = await getTemperature(madrid, "fahrenheit");

    expect(temperature).toBe(68);
    expect(lastUrl().searchParams.get("temperature_unit")).toBe("fahrenheit");
  });

  test("acepta temperatura 0 y valores negativos", async () => {
    fetchSpy = mockFetch(() =>
      jsonResponse({ current: { temperature_2m: 0 } }),
    );
    expect(await getTemperature(madrid, "celsius")).toBe(0);

    fetchSpy.mockRestore();
    fetchSpy = mockFetch(() =>
      jsonResponse({ current: { temperature_2m: -12.3 } }),
    );
    expect(await getTemperature(madrid, "celsius")).toBe(-12.3);
  });

  test.each([
    ["payload nulo", null],
    ["payload no objeto", "21"],
    ["sin current", {}],
    ["current no objeto", { current: 21 }],
    ["sin temperature_2m", { current: {} }],
    ["temperatura nula", { current: { temperature_2m: null } }],
    ["temperatura textual", { current: { temperature_2m: "21" } }],
  ])("lanza WeatherError con %s", async (_label, payload) => {
    fetchSpy = mockFetch(() => jsonResponse(payload));

    const promise = getTemperature(madrid, "celsius");

    await expect(promise).rejects.toBeInstanceOf(WeatherError);
    await expect(promise).rejects.toThrow(
      "El servicio del clima no devolvió una temperatura válida.",
    );
  });

  test("propaga errores de red y HTTP", async () => {
    fetchSpy = mockFetch(() => {
      throw new TypeError("fetch failed");
    });
    await expect(getTemperature(madrid, "celsius")).rejects.toThrow(
      "No se pudo conectar con el servicio del clima.",
    );

    fetchSpy.mockRestore();
    fetchSpy = mockFetch(() => textResponse("error", 502));
    await expect(getTemperature(madrid, "celsius")).rejects.toThrow(
      "El servicio del clima respondió con un error (HTTP 502).",
    );
  });
});

describe("getForecast", () => {
  test("solicita el pronóstico con los parámetros esperados en celsius", async () => {
    const days = makeForecastDays(7);
    fetchSpy = mockFetch(() => jsonResponse(makeForecastResponse(days)));

    const forecast = await getForecast(madrid, "celsius");

    expect(forecast).toEqual(days);
    const url = lastUrl();
    expect(url.origin).toBe("https://api.open-meteo.com");
    expect(url.pathname).toBe("/v1/forecast");
    expect(url.searchParams.get("latitude")).toBe(String(madrid.latitude));
    expect(url.searchParams.get("longitude")).toBe(String(madrid.longitude));
    expect(url.searchParams.get("daily")).toBe(
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    );
    expect(url.searchParams.get("forecast_days")).toBe("7");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.has("temperature_unit")).toBe(false);
  });

  test("solicita fahrenheit y conserva precipitaciones nulas", async () => {
    const days = [
      makeForecastDay({ precipitationProbabilityMax: null }),
      makeForecastDay({
        date: "2026-01-02",
        weatherCode: 61,
        min: -2.5,
        max: 7.5,
        precipitationProbabilityMax: 80,
      }),
    ];
    fetchSpy = mockFetch(() => jsonResponse(makeForecastResponse(days)));

    const forecast = await getForecast(madrid, "fahrenheit");

    expect(forecast).toEqual(days);
    expect(forecast[0]?.precipitationProbabilityMax).toBeNull();
    expect(lastUrl().searchParams.get("temperature_unit")).toBe("fahrenheit");
  });

  test("acepta un pronóstico de un solo día", async () => {
    const days = [makeForecastDay()];
    fetchSpy = mockFetch(() => jsonResponse(makeForecastResponse(days)));

    expect(await getForecast(madrid, "celsius")).toEqual(days);
  });

  test("lanza WeatherError si falta daily o no es un objeto", async () => {
    for (const payload of [null, "texto", {}, { daily: [] }, { daily: 1 }]) {
      fetchSpy?.mockRestore();
      fetchSpy = mockFetch(() => jsonResponse(payload));

      await expect(getForecast(madrid, "celsius")).rejects.toThrow(
        "El servicio del clima no devolvió un pronóstico válido.",
      );
    }
  });

  test("lanza WeatherError si los arreglos tienen longitudes distintas", async () => {
    const response = makeForecastResponse(makeForecastDays(7)) as {
      daily: Record<string, unknown>;
    };

    for (const mutate of [
      (daily: Record<string, unknown>) => daily.time = ["2026-01-01"],
      (daily: Record<string, unknown>) => daily.weather_code = [0, 1],
      (daily: Record<string, unknown>) => daily.temperature_2m_max = [],
      (daily: Record<string, unknown>) => daily.temperature_2m_min = [1],
      (daily: Record<string, unknown>) =>
        daily.precipitation_probability_max = [10, 20],
    ]) {
      const copy = structuredClone(response);
      mutate(copy.daily);
      fetchSpy?.mockRestore();
      fetchSpy = mockFetch(() => jsonResponse(copy));

      await expect(getForecast(madrid, "celsius")).rejects.toThrow(
        "El servicio del clima no devolvió un pronóstico válido.",
      );
    }
  });

  test("lanza WeatherError si los campos tienen tipos inválidos", async () => {
    const valid = makeForecastResponse(makeForecastDays(7)) as {
      daily: Record<string, unknown>;
    };

    const mutations: Array<(daily: Record<string, unknown>) => void> = [
      (daily) => daily.time = ["", "2026-01-02"],
      (daily) => daily.time = "2026-01-01",
      (daily) => daily.weather_code = "0",
      (daily) => daily.weather_code = [0, "1", 2, 3, 4, 5, 6],
      (daily) => daily.temperature_2m_max = [10, null, 10, 10, 10, 10, 10],
      (daily) => daily.temperature_2m_min = [1, "2", 1, 1, 1, 1, 1],
      (daily) => daily.precipitation_probability_max = [10, "20", 10, 10, 10, 10, 10],
      (daily) => delete daily.precipitation_probability_max,
    ];

    for (const mutate of mutations) {
      const copy = structuredClone(valid);
      mutate(copy.daily);
      fetchSpy?.mockRestore();
      fetchSpy = mockFetch(() => jsonResponse(copy));

      await expect(getForecast(madrid, "celsius")).rejects.toThrow(
        "El servicio del clima no devolvió un pronóstico válido.",
      );
    }
  });

  test("lanza WeatherError si daily.time está vacío", async () => {
    fetchSpy = mockFetch(() =>
      jsonResponse({
        daily: {
          time: [],
          weather_code: [],
          temperature_2m_max: [],
          temperature_2m_min: [],
          precipitation_probability_max: [],
        },
      }),
    );

    await expect(getForecast(madrid, "celsius")).rejects.toThrow(
      "El servicio del clima no devolvió un pronóstico válido.",
    );
  });

  test("propaga errores de red y JSON inválido", async () => {
    fetchSpy = mockFetch(() => {
      throw new TypeError("fetch failed");
    });
    await expect(getForecast(madrid, "celsius")).rejects.toThrow(
      "No se pudo conectar con el servicio del clima.",
    );

    fetchSpy.mockRestore();
    fetchSpy = mockFetch(() => textResponse("roto"));
    await expect(getForecast(madrid, "celsius")).rejects.toThrow(
      "El servicio del clima devolvió una respuesta inválida.",
    );
  });
});
