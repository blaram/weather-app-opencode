import { afterEach, describe, expect, test } from "bun:test";

import { WeatherError, fetchJson } from "../../src/api/http.ts";
import { jsonResponse, mockFetch, textResponse, type FetchSpy } from "../helpers/fetch.ts";

let fetchSpy: FetchSpy | null = null;

afterEach(() => {
  fetchSpy?.mockRestore();
  fetchSpy = null;
});

describe("fetchJson", () => {
  test("devuelve el JSON parseado de una respuesta correcta", async () => {
    fetchSpy = mockFetch(() => jsonResponse({ current: { temperature_2m: 21.5 } }));

    const data = await fetchJson(new URL("https://api.open-meteo.com/v1/forecast?x=1"));

    expect(data).toEqual({ current: { temperature_2m: 21.5 } });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  test("llama a fetch con la URL y una señal de timeout", async () => {
    fetchSpy = mockFetch(() => jsonResponse({ ok: true }));
    const url = new URL("https://example.test/data?a=1");

    await fetchJson(url);

    const call = fetchSpy.mock.calls[0];
    expect(call?.[0]).toBe(url);
    expect(call?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });

  test("devuelve valores JSON primitivos o nulos sin fallar", async () => {
    fetchSpy = mockFetch(() => jsonResponse(null));
    expect(await fetchJson(new URL("https://example.test/null"))).toBeNull();

    fetchSpy.mockRestore();
    fetchSpy = mockFetch(() => jsonResponse([1, 2, 3]));
    expect(await fetchJson(new URL("https://example.test/array"))).toEqual([
      1, 2, 3,
    ]);
  });

  test("lanza WeatherError si falla la conexión", async () => {
    fetchSpy = mockFetch(() => {
      throw new TypeError("fetch failed");
    });

    const promise = fetchJson(new URL("https://example.test"));

    await expect(promise).rejects.toBeInstanceOf(WeatherError);
    await expect(promise).rejects.toThrow(
      "No se pudo conectar con el servicio del clima. Revisa tu conexión a internet.",
    );
  });

  test.each([400, 404, 429, 500, 503])(
    "lanza WeatherError con el código HTTP %i",
    async (status) => {
      fetchSpy = mockFetch(() => jsonResponse({ error: true }, status));

      const promise = fetchJson(new URL("https://example.test"));

      await expect(promise).rejects.toBeInstanceOf(WeatherError);
      await expect(promise).rejects.toThrow(
        `El servicio del clima respondió con un error (HTTP ${status}). Intenta de nuevo más tarde.`,
      );
    },
  );

  test("lanza WeatherError si el cuerpo no es JSON válido", async () => {
    fetchSpy = mockFetch(() => textResponse("no es json"));

    const promise = fetchJson(new URL("https://example.test"));

    await expect(promise).rejects.toBeInstanceOf(WeatherError);
    await expect(promise).rejects.toThrow(
      "El servicio del clima devolvió una respuesta inválida.",
    );
  });

  test("propaga WeatherError con nombre correcto", async () => {
    fetchSpy = mockFetch(() => textResponse("", 500));

    try {
      await fetchJson(new URL("https://example.test"));
      throw new Error("debía fallar");
    } catch (error) {
      expect(error).toBeInstanceOf(WeatherError);
      expect((error as WeatherError).name).toBe("WeatherError");
    }
  });
});
