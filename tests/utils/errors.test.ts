import { describe, expect, test } from "bun:test";

import { WeatherError } from "../../src/api/http.ts";
import { AppError, errorMessage } from "../../src/utils/errors.ts";

describe("AppError", () => {
  test("es una instancia de Error con nombre AppError", () => {
    const error = new AppError("mensaje de prueba");

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AppError);
    expect(error.name).toBe("AppError");
    expect(error.message).toBe("mensaje de prueba");
  });
});

describe("errorMessage", () => {
  test("devuelve el mensaje de un AppError", () => {
    expect(errorMessage(new AppError("Fallo controlado."))).toBe(
      "Fallo controlado.",
    );
  });

  test("devuelve el mensaje de una subclase como WeatherError", () => {
    const error = new WeatherError("sin conexión");

    expect(error).toBeInstanceOf(AppError);
    expect(error.name).toBe("WeatherError");
    expect(errorMessage(error)).toBe("sin conexión");
  });

  test("devuelve el mensaje genérico para errores no controlados", () => {
    const expected = "Ocurrió un error inesperado. Intenta de nuevo.";

    expect(errorMessage(new Error("boom"))).toBe(expected);
    expect(errorMessage("texto")).toBe(expected);
    expect(errorMessage(null)).toBe(expected);
    expect(errorMessage(undefined)).toBe(expected);
    expect(errorMessage({ message: "falso" })).toBe(expected);
  });
});
