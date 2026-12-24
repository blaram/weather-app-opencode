import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  renderCityList,
  renderCityOptions,
  showError,
  showSuccess,
  showWarning,
} from "../../src/presentation/output.ts";
import {
  captureConsole,
  stripAnsi,
  type ConsoleCapture,
} from "../helpers/io.ts";
import { madrid, makeCity, makeConfig, ottawa } from "../helpers/fixtures.ts";

let consoleCapture: ConsoleCapture;

beforeEach(() => {
  consoleCapture = captureConsole();
});

afterEach(() => {
  consoleCapture.restore();
});

describe("renderCityList", () => {
  test("devuelve cadena vacía sin ciudades", () => {
    expect(renderCityList(makeConfig())).toBe("");
  });

  test("numera las ciudades y marca la default", () => {
    const output = stripAnsi(
      renderCityList(
        makeConfig({
          cities: [madrid, ottawa],
          defaultCityId: ottawa.id,
        }),
      ),
    );
    const lines = output.split("\n");

    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("1.");
    expect(lines[0]).toContain("Madrid, España");
    expect(lines[0]).not.toContain("(default)");
    expect(lines[1]).toContain("2.");
    expect(lines[1]).toBe("  2. Ottawa, Ontario, Canadá (default)");
  });

  test("no marca ninguna ciudad si no hay default guardado", () => {
    const output = stripAnsi(
      renderCityList(makeConfig({ cities: [madrid], defaultCityId: null })),
    );

    expect(output).not.toContain("(default)");
  });
});

describe("renderCityOptions", () => {
  test("numera las ciudades sin coordenadas si las etiquetas son únicas", () => {
    const output = stripAnsi(renderCityOptions([madrid, ottawa]));
    const lines = output.split("\n");

    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("  1. Madrid, España");
    expect(lines[1]).toBe("  2. Ottawa, Ontario, Canadá");
    expect(output).not.toContain("40.4168");
  });

  test("muestra coordenadas solo cuando dos etiquetas coinciden", () => {
    const springfieldA = makeCity({
      id: 10,
      name: "Springfield",
      admin1: "Illinois",
      country: "Estados Unidos",
      latitude: 39.7817,
      longitude: -89.6501,
    });
    const springfieldB = makeCity({
      id: 20,
      name: "Springfield",
      admin1: "Illinois",
      country: "Estados Unidos",
      latitude: 39.8,
      longitude: -89.65,
    });
    const output = stripAnsi(
      renderCityOptions([springfieldA, springfieldB, madrid]),
    );
    const lines = output.split("\n");

    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("Springfield, Illinois, Estados Unidos");
    expect(lines[0]).toContain("(39.7817, -89.6501)");
    expect(lines[1]).toContain("(39.8, -89.65)");
    expect(lines[2]).toBe("  3. Madrid, España");
  });

  test("devuelve cadena vacía sin ciudades", () => {
    expect(renderCityOptions([])).toBe("");
  });
});

describe("showError", () => {
  test("muestra el mensaje con el prefijo de error", () => {
    showError("Algo falló.");

    expect(consoleCapture.logs).toHaveLength(1);
    expect(consoleCapture.output).toContain("✖ Algo falló.");
  });
});

describe("showWarning", () => {
  test("muestra el mensaje con el prefijo de aviso", () => {
    showWarning("Cuidado.");

    expect(consoleCapture.logs).toHaveLength(1);
    expect(consoleCapture.output).toContain("Aviso: Cuidado.");
  });
});

describe("showSuccess", () => {
  test("muestra el mensaje con el símbolo de éxito", () => {
    showSuccess("Hecho.");

    expect(consoleCapture.logs).toHaveLength(1);
    expect(consoleCapture.output).toContain("✔ Hecho.");
  });
});
