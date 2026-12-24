import { afterEach, describe, expect, test } from "bun:test";

import { parseCity, searchCities } from "../../src/api/geocoding.ts";
import { WeatherError } from "../../src/api/http.ts";
import {
  jsonResponse,
  mockFetch,
  textResponse,
  type FetchSpy,
} from "../helpers/fetch.ts";
import {
  makeCity,
  makeGeocodingResponse,
  makeGeocodingResult,
  ottawa,
} from "../helpers/fixtures.ts";

let fetchSpy: FetchSpy | null = null;

afterEach(() => {
  fetchSpy?.mockRestore();
  fetchSpy = null;
});

describe("parseCity", () => {
  test("parsea una ciudad completa y recorta espacios", () => {
    expect(
      parseCity({
        id: 7,
        name: "  Ottawa  ",
        latitude: 45.41117,
        longitude: -75.69812,
        country: "  Canadá  ",
        admin1: "  Ontario  ",
        population: 1000000,
      }),
    ).toEqual({
      id: 7,
      name: "Ottawa",
      latitude: 45.41117,
      longitude: -75.69812,
      country: "Canadá",
      admin1: "Ontario",
    });
  });

  test("acepta id 0 y coordenadas 0", () => {
    expect(
      parseCity({
        id: 0,
        name: "Null Island",
        latitude: 0,
        longitude: 0,
      }),
    ).toEqual({
      id: 0,
      name: "Null Island",
      latitude: 0,
      longitude: 0,
    });
  });

  test("omite país y región ausentes, vacíos o no textuales", () => {
    for (const extra of [
      {},
      { country: "" },
      { country: "   ", admin1: "   " },
      { country: 42, admin1: null },
    ]) {
      expect(
        parseCity({
          id: 1,
          name: "Quito",
          latitude: -0.18,
          longitude: -78.47,
          ...extra,
        }),
      ).toEqual({
        id: 1,
        name: "Quito",
        latitude: -0.18,
        longitude: -78.47,
      });
    }
  });

  test("rechaza valores que no son objetos", () => {
    for (const value of [null, undefined, "Madrid", 3, true]) {
      expect(parseCity(value)).toBeNull();
    }
  });

  test("rechaza ciudades con id inválido", () => {
    for (const id of [undefined, "1", null, Number.NaN, Infinity, -Infinity]) {
      expect(
        parseCity({
          ...makeGeocodingResult(),
          id,
        }),
      ).toBeNull();
    }
  });

  test("rechaza ciudades con nombre inválido", () => {
    for (const name of [undefined, "", "   ", 5, null]) {
      expect(
        parseCity({
          ...makeGeocodingResult(),
          name,
        }),
      ).toBeNull();
    }
  });

  test("rechaza ciudades con coordenadas inválidas", () => {
    for (const coordinate of [undefined, "40", null, Number.NaN, Infinity]) {
      expect(
        parseCity({ ...makeGeocodingResult(), latitude: coordinate }),
      ).toBeNull();
      expect(
        parseCity({ ...makeGeocodingResult(), longitude: coordinate }),
      ).toBeNull();
    }
  });
});

describe("searchCities", () => {
  function lastUrl(): URL {
    const call = fetchSpy?.mock.calls[0];
    const input = call?.[0];
    return input instanceof URL ? input : new URL(String(input));
  }

  test("consulta la API de geocoding con los parámetros esperados", async () => {
    fetchSpy = mockFetch(() =>
      jsonResponse(makeGeocodingResponse([makeGeocodingResult()])),
    );
    const cities = await searchCities("Madrid");

    expect(cities).toEqual([makeCity()]);

    const url = lastUrl();
    expect(url.origin).toBe("https://geocoding-api.open-meteo.com");
    expect(url.pathname).toBe("/v1/search");
    expect(url.searchParams.get("name")).toBe("Madrid");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("language")).toBe("es");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("respeta el parámetro count y codifica nombres con espacios y acentos", async () => {
    fetchSpy = mockFetch(() =>
      jsonResponse(makeGeocodingResponse([makeGeocodingResult()])),
    );

    await searchCities("São Paulo", 3);

    const url = lastUrl();
    expect(url.searchParams.get("name")).toBe("São Paulo");
    expect(url.searchParams.get("count")).toBe("3");
  });

  test("filtra resultados inválidos y duplicados por id", async () => {
    fetchSpy = mockFetch(() =>
      jsonResponse({
        results: [
          makeGeocodingResult(),
          makeGeocodingResult({ name: "Madrid duplicada" }),
          makeGeocodingResult({ id: "inválido" }),
          null,
          makeGeocodingResult({
            id: 2,
            name: "Ottawa",
            admin1: "Ontario",
            country: "Canadá",
            latitude: 45.41117,
            longitude: -75.69812,
          }),
        ],
      }),
    );

    const cities = await searchCities("Madrid");

    expect(cities).toEqual([makeCity(), { ...ottawa, id: 2 }]);
  });

  test.each([
    ["sin results", {}],
    ["results vacío", makeGeocodingResponse([])],
    ["results no es arreglo", { results: "Madrid" }],
    ["payload no es objeto", "texto"],
    ["payload nulo", null],
    [
      "todos los resultados inválidos",
      makeGeocodingResponse([{ id: "x" }, makeGeocodingResult({ name: "" })]),
    ],
  ])("lanza WeatherError cuando %s", async (_label, payload) => {
    fetchSpy = mockFetch(() => jsonResponse(payload));

    const promise = searchCities("Atlantis");

    await expect(promise).rejects.toBeInstanceOf(WeatherError);
    await expect(promise).rejects.toThrow(
      "No se encontró la ciudad «Atlantis».",
    );
  });

  test("propaga el error de red de fetchJson", async () => {
    fetchSpy = mockFetch(() => {
      throw new TypeError("fetch failed");
    });

    await expect(searchCities("Madrid")).rejects.toThrow(
      "No se pudo conectar con el servicio del clima.",
    );
  });

  test("propaga el error de respuesta no válida", async () => {
    fetchSpy = mockFetch(() => textResponse("no json"));

    await expect(searchCities("Madrid")).rejects.toThrow(
      "El servicio del clima devolvió una respuesta inválida.",
    );
  });
});
