import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { persist } from "../../src/actions/persist.ts";
import {
  createTempConfigDir,
  type TempConfigDir,
} from "../helpers/configDir.ts";
import {
  captureConsole,
  type ConsoleCapture,
} from "../helpers/io.ts";
import { madrid, makeConfig } from "../helpers/fixtures.ts";

let consoleCapture: ConsoleCapture;
let tempConfig: TempConfigDir;

beforeEach(async () => {
  consoleCapture = captureConsole();
  tempConfig = await createTempConfigDir();
});

afterEach(async () => {
  consoleCapture.restore();
  await tempConfig.cleanup();
});

describe("persist", () => {
  test("guarda la configuración en el archivo de XDG_CONFIG_HOME", async () => {
    const config = makeConfig({
      unit: "fahrenheit",
      cities: [madrid],
      defaultCityId: madrid.id,
    });

    await persist(config);

    expect(await tempConfig.readSaved()).toEqual(config);
    expect(consoleCapture.output).toBe("");
  });

  test("muestra error y no lanza si no se puede guardar", async () => {
    const blocker = join(tempConfig.root, "blocked");
    await writeFile(blocker, "no soy un directorio");
    process.env.XDG_CONFIG_HOME = blocker;
    const config = makeConfig({ cities: [madrid], defaultCityId: madrid.id });

    await persist(config);

    expect(consoleCapture.output).toContain(
      "No se pudo guardar la configuración. Revisa los permisos del archivo.",
    );
    await expect(tempConfig.readSaved()).resolves.toBeNull();
  });

  test("sobrescribe una configuración previa", async () => {
    const first = makeConfig({
      unit: "celsius",
      cities: [madrid],
      defaultCityId: madrid.id,
    });
    const second = makeConfig({
      unit: "fahrenheit",
      cities: [],
      defaultCityId: null,
    });

    await persist(first);
    await persist(second);

    expect(await tempConfig.readSaved()).toEqual(second);
  });
});
