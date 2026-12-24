import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  captureConsole,
  captureStdout,
  stripAnsi,
  type ConsoleCapture,
  type StdoutCapture,
} from "../helpers/io.ts";
import { resetReadline } from "../helpers/flows.ts";
import { madrid, makeConfig, ottawa } from "../helpers/fixtures.ts";

const { defineActions, renderMenu, renderForecastMenu, selectAction } =
  await import("../../src/presentation/menu.ts");

import type { MenuAction } from "../../src/types/MenuOption.ts";
import type { Config } from "../../src/types/Config.ts";

let consoleCapture: ConsoleCapture;
let stdout: StdoutCapture;

function makeActions(): MenuAction[] {
  return [
    {
      key: "1",
      label: "1. Clima",
      run: async () => {},
    },
    {
      key: "2",
      label: (config) => `2. Ciudades (${config.cities.length})`,
      run: async () => {},
    },
  ];
}

beforeEach(() => {
  resetReadline();
  consoleCapture = captureConsole();
  stdout = captureStdout();
});

afterEach(() => {
  consoleCapture.restore();
  stdout.restore();
});

describe("defineActions", () => {
  test("devuelve las acciones en el mismo orden", () => {
    const actions = makeActions();

    expect(defineActions(actions)).toBe(actions);
  });

  test("acepta claves únicas no vacías", () => {
    const actions: MenuAction[] = [
      { key: "1", label: "a", run: async () => {} },
      { key: "menu", label: "b", run: async () => {} },
      { key: " 9 ", label: "c", run: async () => {} },
    ];

    expect(defineActions(actions)).toHaveLength(3);
  });

  test.each(["", "   "])("rechaza la clave vacía %p", (key) => {
    expect(() =>
      defineActions([{ key, label: "Vacía", run: async () => {} }]),
    ).toThrow("Menu action key must not be empty.");
  });

  test("rechaza claves duplicadas", () => {
    expect(() =>
      defineActions([
        { key: "1", label: "Primera", run: async () => {} },
        { key: "1", label: "Duplicada", run: async () => {} },
      ]),
    ).toThrow("Duplicate menu action key: 1");
  });
});

describe("renderMenu", () => {
  test("muestra el título, los separadores y las etiquetas", () => {
    const actions = makeActions();
    const config = makeConfig({ cities: [madrid, ottawa] });

    const lines = stripAnsi(renderMenu(config, actions)).split("\n");

    expect(lines).toHaveLength(actions.length + 4);
    expect(lines[0]).toBe("═".repeat(40));
    expect(lines[1]).toContain("WEATHER CLI");
    expect(lines[2]).toBe("═".repeat(40));
    expect(lines[3]).toBe("  1. Clima");
    expect(lines[4]).toBe("  2. Ciudades (2)");
    expect(lines[5]).toBe("═".repeat(40));
  });

  test("evalúa las etiquetas dinámicas con la configuración actual", () => {
    const actions = makeActions();
    const empty = stripAnsi(renderMenu(makeConfig(), actions));
    const withCities = stripAnsi(
      renderMenu(makeConfig({ cities: [madrid] }), actions),
    );

    expect(empty).toContain("2. Ciudades (0)");
    expect(withCities).toContain("2. Ciudades (1)");
  });

  test("funciona sin acciones", () => {
    const lines = stripAnsi(renderMenu(makeConfig(), [])).split("\n");

    expect(lines).toHaveLength(4);
    expect(lines[1]).toContain("WEATHER CLI");
  });
});

describe("renderForecastMenu", () => {
  test("muestra las opciones y el número de ciudades", () => {
    const output = stripAnsi(
      renderForecastMenu(makeConfig({ cities: [madrid, ottawa] })),
    );

    expect(output).toContain("Pronóstico de 7 días");
    expect(output).toContain("1. Ciudad default");
    expect(output).toContain("2. Todas las ciudades (2)");
    expect(output).toContain("0. Volver");
  });
});

describe("selectAction", () => {
  function buildConfig(): Config {
    return makeConfig({ cities: [madrid] });
  }

  test("devuelve la acción seleccionada y muestra el menú", async () => {
    resetReadline(" 2 ");
    const actions = makeActions();
    const config = buildConfig();

    const action = await selectAction(actions, config, "inválida");

    expect(action).toBe(actions[1]!);
    expect(consoleCapture.output).toContain("WEATHER CLI");
    expect(consoleCapture.output).toContain("1. Clima");
    expect(consoleCapture.output).toContain("2. Ciudades (1)");
    expect(stdout.output).toContain("Selecciona una opción");
  });

  test("muestra el mensaje de error y devuelve null con opción inválida", async () => {
    resetReadline("9");
    const actions = makeActions();

    const action = await selectAction(
      actions,
      buildConfig(),
      "Opción inválida personalizada.",
    );

    expect(action).toBeNull();
    expect(consoleCapture.output).toContain("Opción inválida personalizada.");
  });

  test("trata una línea vacía como opción inválida", async () => {
    resetReadline("");
    const actions = makeActions();

    const action = await selectAction(actions, buildConfig(), "inválida");

    expect(action).toBeNull();
    expect(consoleCapture.output).toContain("inválida");
  });

  test("propaga InputClosed al cerrarse la entrada", async () => {
    resetReadline();
    const actions = makeActions();

    await expect(
      selectAction(actions, buildConfig(), "inválida"),
    ).rejects.toBeInstanceOf(
      (await import("../../src/presentation/input.ts")).InputClosed,
    );
  });

  test("devuelve acciones marcadas como salida", async () => {
    resetReadline("9");
    const actions: MenuAction[] = [
      {
        key: "9",
        label: "9. Salir",
        exit: true,
        run: async () => {},
      },
    ];

    const action = await selectAction(actions, buildConfig(), "inválida");

    expect(action?.exit).toBe(true);
  });
});
