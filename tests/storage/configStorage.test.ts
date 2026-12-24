import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import {
  configPath,
  defaultConfig,
  getDefaultCity,
  loadConfig,
  normalizeConfig,
  saveConfig,
} from "../../src/storage/configStorage.ts";
import {
  madrid,
  makeCity,
  makeConfig,
  makeGeocodingResult,
  ottawa,
} from "../helpers/fixtures.ts";
import { makeTempDir, removeTempDir } from "../helpers/temp.ts";

let tempDirs: string[] = [];
let savedXdg: string | undefined;

async function tempDir(): Promise<string> {
  const dir = await makeTempDir();
  tempDirs.push(dir);
  return dir;
}

beforeEach(() => {
  savedXdg = process.env.XDG_CONFIG_HOME;
});

afterEach(async () => {
  if (savedXdg === undefined) delete process.env.XDG_CONFIG_HOME;
  else process.env.XDG_CONFIG_HOME = savedXdg;

  for (const dir of tempDirs) await removeTempDir(dir);
  tempDirs = [];
});

describe("defaultConfig", () => {
  test("devuelve la configuración por defecto", () => {
    expect(defaultConfig()).toEqual({
      version: 1,
      unit: "celsius",
      defaultCityId: null,
      cities: [],
    });
  });

  test("devuelve una instancia nueva en cada llamada", () => {
    const first = defaultConfig();
    first.cities.push(madrid);

    expect(defaultConfig().cities).toEqual([]);
  });
});

describe("configPath", () => {
  test("usa XDG_CONFIG_HOME cuando está definido", () => {
    process.env.XDG_CONFIG_HOME = "/tmp/xdg-custom";

    expect(configPath()).toBe("/tmp/xdg-custom/weather-cli/config.json");
  });

  test("usa ~/.config cuando XDG_CONFIG_HOME está vacío o ausente", () => {
    const expected = join(homedir(), ".config", "weather-cli", "config.json");

    delete process.env.XDG_CONFIG_HOME;
    expect(configPath()).toBe(expected);

    process.env.XDG_CONFIG_HOME = "";
    expect(configPath()).toBe(expected);

    process.env.XDG_CONFIG_HOME = "   ";
    expect(configPath()).toBe(expected);
  });
});

describe("normalizeConfig", () => {
  test("devuelve la configuración por defecto para valores no válidos", () => {
    for (const raw of [null, undefined, "texto", 42, []]) {
      expect(normalizeConfig(raw)).toEqual(defaultConfig());
    }
  });

  test("acepta unidades válidas y descarta unidades desconocidas", () => {
    expect(normalizeConfig({ unit: "fahrenheit" }).unit).toBe("fahrenheit");
    expect(normalizeConfig({ unit: "celsius" }).unit).toBe("celsius");
    expect(normalizeConfig({ unit: "kelvin" }).unit).toBe("celsius");
  });

  test("filtra ciudades inválidas y elimina ids duplicados", () => {
    const raw = {
      cities: [
        makeGeocodingResult(),
        makeGeocodingResult({ name: "Madrid duplicada" }),
        makeGeocodingResult({ id: "no-numero", name: "Inválida" }),
        makeGeocodingResult({
          id: 2,
          name: "  Ottawa  ",
          admin1: "  Ontario  ",
          country: "  Canadá  ",
          latitude: 45.41117,
          longitude: -75.69812,
        }),
        null,
        123,
      ],
    };

    const config = normalizeConfig(raw);

    expect(config.cities).toEqual([
      madrid,
      makeCity({
        id: 2,
        name: "Ottawa",
        admin1: "Ontario",
        country: "Canadá",
        latitude: 45.41117,
        longitude: -75.69812,
      }),
    ]);
  });

  test("ignora ciudades cuando no es un arreglo", () => {
    expect(normalizeConfig({ cities: "Madrid" }).cities).toEqual([]);
  });

  test("valida defaultCityId contra las ciudades guardadas", () => {
    const cities = [makeGeocodingResult(), makeGeocodingResult({ id: 2 })];

    expect(
      normalizeConfig({ cities, defaultCityId: 2 }).defaultCityId,
    ).toBe(2);
    expect(
      normalizeConfig({ cities, defaultCityId: 999 }).defaultCityId,
    ).toBeNull();
    expect(
      normalizeConfig({ cities, defaultCityId: "1" }).defaultCityId,
    ).toBeNull();
    expect(normalizeConfig({ cities }).defaultCityId).toBeNull();
  });

  test("ignora campos desconocidos", () => {
    const config = normalizeConfig({
      version: 99,
      extra: true,
      unit: "fahrenheit",
    });

    expect(config).toEqual({
      version: 1,
      unit: "fahrenheit",
      defaultCityId: null,
      cities: [],
    });
  });
});

describe("loadConfig", () => {
  test("devuelve la configuración por defecto si el archivo no existe", async () => {
    const path = join(await tempDir(), "no-existe", "config.json");

    const result = await loadConfig(path);

    expect(result.config).toEqual(defaultConfig());
    expect(result.warning).toBeUndefined();
  });

  test("carga y normaliza un archivo válido", async () => {
    const path = join(await tempDir(), "config.json");
    await writeFile(
      path,
      JSON.stringify({
        version: 1,
        unit: "fahrenheit",
        defaultCityId: 1,
        cities: [makeGeocodingResult(), makeGeocodingResult({ id: 2 })],
      }),
    );

    const result = await loadConfig(path);

    expect(result.warning).toBeUndefined();
    expect(result.config).toEqual({
      version: 1,
      unit: "fahrenheit",
      defaultCityId: 1,
      cities: [madrid, makeCity({ id: 2 })],
    });
  });

  test("usa valores por defecto con aviso si el JSON es inválido", async () => {
    const path = join(await tempDir(), "config.json");
    await writeFile(path, "{ json roto");

    const result = await loadConfig(path);

    expect(result.config).toEqual(defaultConfig());
    expect(result.warning).toContain(path);
    expect(result.warning).toContain("valores por defecto");
  });

  test("normaliza un JSON válido con estructura incorrecta", async () => {
    const path = join(await tempDir(), "config.json");
    await writeFile(path, JSON.stringify("no es un objeto"));

    const result = await loadConfig(path);

    expect(result.config).toEqual(defaultConfig());
    expect(result.warning).toBeUndefined();
  });
});

describe("saveConfig", () => {
  test("crea directorios, escribe JSON indentado y no deja archivos temporales", async () => {
    const dir = await tempDir();
    const path = join(dir, "nested", "weather-cli", "config.json");
    const config = makeConfig({
      unit: "fahrenheit",
      defaultCityId: madrid.id,
      cities: [madrid],
    });

    await saveConfig(config, path);

    const content = await readFile(path, "utf8");
    expect(content).toBe(`${JSON.stringify(config, null, 2)}\n`);
    expect(existsSync(`${path}.tmp`)).toBe(false);
  });

  test("sobrescribe una configuración existente", async () => {
    const dir = await tempDir();
    const path = join(dir, "config.json");
    await saveConfig(makeConfig({ cities: [madrid], defaultCityId: 1 }), path);
    await saveConfig(
      makeConfig({
        unit: "fahrenheit",
        cities: [ottawa],
        defaultCityId: ottawa.id,
      }),
      path,
    );

    const result = await loadConfig(path);

    expect(result.warning).toBeUndefined();
    expect(result.config.unit).toBe("fahrenheit");
    expect(result.config.cities).toEqual([ottawa]);
    expect(result.config.defaultCityId).toBe(ottawa.id);
  });

  test("se puede leer lo guardado con loadConfig", async () => {
    const dir = await tempDir();
    const path = join(dir, "config.json");
    const config = makeConfig({
      unit: "celsius",
      cities: [madrid, ottawa],
      defaultCityId: ottawa.id,
    });

    await saveConfig(config, path);
    const result = await loadConfig(path);

    expect(result.warning).toBeUndefined();
    expect(result.config).toEqual(config);
  });
});

describe("getDefaultCity", () => {
  test("devuelve null si no hay default", () => {
    expect(getDefaultCity(makeConfig())).toBeNull();
    expect(
      getDefaultCity(makeConfig({ cities: [madrid], defaultCityId: null })),
    ).toBeNull();
  });

  test("devuelve la ciudad default", () => {
    expect(
      getDefaultCity(
        makeConfig({ cities: [madrid, ottawa], defaultCityId: ottawa.id }),
      ),
    ).toEqual(ottawa);
  });

  test("devuelve null si el default no existe en la lista", () => {
    expect(
      getDefaultCity(makeConfig({ cities: [madrid], defaultCityId: 999 })),
    ).toBeNull();
  });
});
