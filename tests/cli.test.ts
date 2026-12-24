import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { stripAnsi } from "./helpers/io.ts";
import { makeTempDir, removeTempDir } from "./helpers/temp.ts";

const PROJECT_ROOT = join(import.meta.dir, "..");
const SOURCE_PATH = join(PROJECT_ROOT, "src", "index.ts");
const PRELOAD_PATH = join(import.meta.dir, "helpers", "preloadFetch.ts");

let tempDirs: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await makeTempDir("weather-cli-e2e-");
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  for (const dir of tempDirs) await removeTempDir(dir);
  tempDirs = [];
});

function buildEnv(configHome: string): Record<string, string> {
  const env: Record<string, string> = {};

  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined) continue;
    if (key === "FORCE_COLOR" || key === "NO_COLOR") continue;
    if (key === "XDG_CONFIG_HOME") continue;
    env[key] = value;
  }

  env.NO_COLOR = "1";
  env.XDG_CONFIG_HOME = configHome;
  return env;
}

async function runCli(
  input: string,
  configHome: string,
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const proc = Bun.spawn(
    [process.execPath, "--preload", PRELOAD_PATH, SOURCE_PATH],
    {
      cwd: PROJECT_ROOT,
      env: buildEnv(configHome),
      stdin: "pipe",
      stdout: "pipe",
      stderr: "pipe",
    },
  );

  if (input.length > 0) proc.stdin.write(input);
  proc.stdin.end();

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  return { stdout: stripAnsi(stdout), stderr, exitCode };
}

describe("CLI end-to-end", () => {
  test("flujo completo: agregar ciudad, ajustes, clima, pronóstico y salir", async () => {
    const configHome = await tempDir();
    const input =
      [
        "3",
        "Ottawa",
        "s",
        "",
        "8",
        "2",
        "",
        "1",
        "",
        "6",
        "1",
        "",
        "9",
      ].join("\n") + "\n";

    const result = await runCli(input, configHome);

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("Bienvenido a Weather CLI.");
    expect(result.stdout).toContain("Encontrada: Ottawa, Ontario, Canadá");
    expect(result.stdout).toContain("Ottawa se agregó a tu lista.");
    expect(result.stdout).toContain(
      "También se estableció como ciudad default.",
    );
    expect(result.stdout).toContain("Unidad actualizada a °F.");
    expect(result.stdout).toContain("Ottawa, Ontario, Canadá — 68 °F");
    expect(result.stdout).toContain(
      "Ottawa, Ontario, Canadá — Pronóstico de 7 días",
    );
    expect(result.stdout).toContain("Hoy");
    expect(result.stdout).toContain("Mañana");
    expect(result.stdout).toContain("Tormenta");
    expect(result.stdout).toContain("¡Hasta luego!");

    const configFile = join(configHome, "weather-cli", "config.json");
    const saved = JSON.parse(await readFile(configFile, "utf8")) as {
      version: number;
      unit: string;
      defaultCityId: number;
      cities: Array<Record<string, unknown>>;
    };

    expect(saved.version).toBe(1);
    expect(saved.unit).toBe("fahrenheit");
    expect(saved.defaultCityId).toBe(6094817);
    expect(saved.cities).toEqual([
      {
        id: 6094817,
        name: "Ottawa",
        latitude: 45.41117,
        longitude: -75.69812,
        country: "Canadá",
        admin1: "Ontario",
      },
    ]);
  });

  test("conserva ciudades y unidad entre reinicios", async () => {
    const configHome = await tempDir();
    const configDir = join(configHome, "weather-cli");
    await mkdir(configDir, { recursive: true });
    await writeFile(
      join(configDir, "config.json"),
      JSON.stringify({
        version: 1,
        unit: "fahrenheit",
        defaultCityId: 6094817,
        cities: [
          {
            id: 6094817,
            name: "Ottawa",
            latitude: 45.41117,
            longitude: -75.69812,
            country: "Canadá",
            admin1: "Ontario",
          },
        ],
      }),
    );

    const result = await runCli("1\n\n9\n", configHome);

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("Ottawa, Ontario, Canadá — 68 °F");
    expect(result.stdout).not.toContain("No hay una ciudad default.");
    expect(result.stdout).toContain("¡Hasta luego!");
  });

  test("opción inválida en el menú muestra error y permite continuar", async () => {
    const configHome = await tempDir();

    const result = await runCli("x\n\n9\n", configHome);

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain(
      "Opción inválida. Elige una opción del menú.",
    );
    expect(result.stdout).toContain("¡Hasta luego!");
    expect(existsSync(join(configHome, "weather-cli", "config.json"))).toBe(
      false,
    );
  });

  test("cierra limpiamente con código 0 si la entrada termina (EOF)", async () => {
    const configHome = await tempDir();

    const result = await runCli("", configHome);

    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("Bienvenido a Weather CLI.");
    expect(result.stdout).toContain("¡Hasta luego!");
  });

  test("lee la configuración corrupta y avisa usando valores por defecto", async () => {
    const configHome = await tempDir();
    const configDir = join(configHome, "weather-cli");
    await mkdir(configDir, { recursive: true });
    await writeFile(join(configDir, "config.json"), "{ json roto");

    const result = await runCli("9\n", configHome);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Aviso:");
    expect(result.stdout).toContain("valores por defecto");
    expect(result.stdout).toContain("¡Hasta luego!");
  });
});
