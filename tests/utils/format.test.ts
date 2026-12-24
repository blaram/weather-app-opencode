import { describe, expect, test } from "bun:test";

import { cityLabel, formatTemperature, renderForecast, unitSymbol } from "../../src/utils/format.ts";
import { makeCity, makeForecastDay, makeForecastDays } from "../helpers/fixtures.ts";

describe("unitSymbol", () => {
  test("devuelve °C para celsius y °F para fahrenheit", () => {
    expect(unitSymbol("celsius")).toBe("°C");
    expect(unitSymbol("fahrenheit")).toBe("°F");
  });
});

describe("formatTemperature", () => {
  test("muestra enteros sin decimales y con el símbolo de unidad", () => {
    expect(formatTemperature(20, "celsius")).toBe("20 °C");
    expect(formatTemperature(68, "fahrenheit")).toBe("68 °F");
    expect(formatTemperature(0, "celsius")).toBe("0 °C");
  });

  test("redondea a un decimal", () => {
    expect(formatTemperature(20.15, "celsius")).toBe("20.2 °C");
    expect(formatTemperature(20.04, "celsius")).toBe("20 °C");
    expect(formatTemperature(70.74, "fahrenheit")).toBe("70.7 °F");
  });

  test("soporta temperaturas negativas", () => {
    expect(formatTemperature(-5.5, "celsius")).toBe("-5.5 °C");
    expect(formatTemperature(-0.04, "fahrenheit")).toBe("0 °F");
  });
});

describe("cityLabel", () => {
  test("incluye nombre, región y país", () => {
    expect(
      cityLabel(
        makeCity({
          name: "Santiago",
          admin1: "Región Metropolitana",
          country: "Chile",
        }),
      ),
    ).toBe("Santiago, Región Metropolitana, Chile");
  });

  test("omite admin1 cuando coincide con el nombre", () => {
    expect(
      cityLabel(
        makeCity({ name: "Madrid", admin1: "Madrid", country: "España" }),
      ),
    ).toBe("Madrid, España");
    expect(
      cityLabel(
        makeCity({ name: "Lima", admin1: "Lima", country: "Perú" }),
      ),
    ).toBe("Lima, Perú");
  });

  test("omite campos opcionales ausentes", () => {
    expect(
      cityLabel(
        makeCity({
          name: "Toledo",
          admin1: undefined,
          country: undefined,
        }),
      ),
    ).toBe("Toledo");
  });

  test("incluye solo país si no hay región", () => {
    expect(
      cityLabel(
        makeCity({ name: "Montevideo", admin1: undefined, country: "Uruguay" }),
      ),
    ).toBe("Montevideo, Uruguay");
  });

  test("ignora cadenas vacías en campos opcionales", () => {
    expect(
      cityLabel(makeCity({ name: "Quito", admin1: "", country: "" })),
    ).toBe("Quito");
  });
});

describe("renderForecast", () => {
  test("incluye cabecera con la ciudad y el título", () => {
    const output = renderForecast(
      makeCity({ name: "Ottawa", admin1: "Ontario", country: "Canadá" }),
      makeForecastDays(7),
      "celsius",
    );

    expect(output).toContain("Ottawa, Ontario, Canadá — Pronóstico de 7 días");
    expect(output).toContain("Día");
    expect(output).toContain("Clima");
    expect(output).toContain("Mín / Máx");
    expect(output).toContain("Lluvia");
  });

  test("etiqueta los dos primeros días como Hoy y Mañana", () => {
    const days = makeForecastDays(3);
    const output = renderForecast(makeCity(), days, "celsius");
    const lines = output.split("\n");
    const rows = lines.slice(3);

    expect(rows).toHaveLength(3);
    expect(rows[0]).toStartWith("  Hoy    ");
    expect(rows[0]).toContain("01");
    expect(rows[1]).toStartWith("  Mañana ");
    expect(rows[1]).toContain("02");
    expect(rows[2]).toStartWith("         ");
    expect(rows[2]).toContain("03");
  });

  test("muestra temperaturas mínima y máxima en la unidad indicada", () => {
    const day = makeForecastDay({ min: 2.5, max: 10 });
    const celsius = renderForecast(makeCity(), [day], "celsius");
    const fahrenheit = renderForecast(makeCity(), [day], "fahrenheit");

    expect(celsius).toContain("2.5 °C / 10 °C");
    expect(fahrenheit).toContain("2.5 °F / 10 °F");
  });

  test("muestra guion cuando no hay probabilidad de lluvia", () => {
    const day = makeForecastDay({ precipitationProbabilityMax: null });
    const output = renderForecast(makeCity(), [day], "celsius");
    const row = output.split("\n").at(-1) ?? "";

    expect(row).toContain("—");
    expect(row).not.toContain("%");
  });

  test("redondea la probabilidad de lluvia a porcentaje entero", () => {
    const day = makeForecastDay({ precipitationProbabilityMax: 54.6 });
    const output = renderForecast(makeCity(), [day], "celsius");

    expect(output).toContain("55 %");
  });

  test.each([
    [0, "Despejado"],
    [1, "Mayormente despejado"],
    [2, "Parcialmente nublado"],
    [3, "Nublado"],
    [45, "Niebla"],
    [48, "Niebla"],
    [51, "Llovizna"],
    [53, "Llovizna"],
    [55, "Llovizna"],
    [56, "Llovizna helada"],
    [57, "Llovizna helada"],
    [61, "Lluvia ligera"],
    [63, "Lluvia moderada"],
    [65, "Lluvia intensa"],
    [66, "Lluvia helada"],
    [67, "Lluvia helada"],
    [71, "Nieve ligera"],
    [73, "Nieve moderada"],
    [75, "Nieve intensa"],
    [77, "Granizo fino"],
    [80, "Chubascos ligeros"],
    [81, "Chubascos moderados"],
    [82, "Chubascos intensos"],
    [85, "Chubascos de nieve"],
    [86, "Nieve intensa"],
    [95, "Tormenta"],
    [96, "Tormenta con granizo"],
    [99, "Tormenta con granizo"],
    [42, "Condición desconocida"],
  ])("traduce el código WMO %i como %s", (code, description) => {
    const output = renderForecast(
      makeCity(),
      [makeForecastDay({ weatherCode: code })],
      "celsius",
    );

    expect(output).toContain(description);
  });
});
