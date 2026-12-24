import { afterEach, beforeEach, describe, expect, test } from "bun:test";

type ColorsModule = typeof import("../../src/utils/colors.ts");

const ENV_KEYS = ["NO_COLOR", "FORCE_COLOR", "TERM"] as const;
let savedEnv: Record<string, string | undefined> = {};
let importCounter = 0;

function setTTY(value: boolean): void {
  if (value) {
    (process.stdout as { isTTY?: boolean }).isTTY = true;
  } else {
    Reflect.deleteProperty(process.stdout, "isTTY");
  }
}

async function loadColors(options: {
  noColor?: string;
  forceColor?: string;
  term?: string;
  tty?: boolean;
}): Promise<ColorsModule> {
  for (const key of ENV_KEYS) delete process.env[key];

  if (options.noColor !== undefined) process.env.NO_COLOR = options.noColor;
  if (options.forceColor !== undefined) {
    process.env.FORCE_COLOR = options.forceColor;
  }
  if (options.term !== undefined) process.env.TERM = options.term;
  setTTY(options.tty ?? false);

  importCounter += 1;
  const specifier = `../../src/utils/colors.ts?case=${importCounter}`;
  return (await import(specifier)) as ColorsModule;
}

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  setTTY(false);
});

describe("color", () => {
  test("no aplica códigos ANSI sin TTY ni FORCE_COLOR", async () => {
    const { color } = await loadColors({ tty: false });

    expect(color.cyan("texto")).toBe("texto");
    expect(color.yellow("texto")).toBe("texto");
    expect(color.green("texto")).toBe("texto");
    expect(color.red("texto")).toBe("texto");
  });

  test("aplica los códigos ANSI correctos en TTY", async () => {
    const { color } = await loadColors({ tty: true });

    expect(color.cyan("texto")).toBe("\x1b[36mtexto\x1b[39m");
    expect(color.yellow("texto")).toBe("\x1b[33mtexto\x1b[39m");
    expect(color.green("texto")).toBe("\x1b[32mtexto\x1b[39m");
    expect(color.red("texto")).toBe("\x1b[31mtexto\x1b[39m");
  });

  test("NO_COLOR desactiva el color incluso en TTY", async () => {
    const { color } = await loadColors({ tty: true, noColor: "1" });

    expect(color.cyan("texto")).toBe("texto");
  });

  test("TERM=dumb desactiva el color incluso en TTY", async () => {
    const { color } = await loadColors({ tty: true, term: "dumb" });

    expect(color.cyan("texto")).toBe("texto");
  });

  test("FORCE_COLOR activa el color sin TTY", async () => {
    const { color } = await loadColors({ tty: false, forceColor: "1" });

    expect(color.cyan("texto")).toBe("\x1b[36mtexto\x1b[39m");
  });

  test("FORCE_COLOR tiene prioridad sobre NO_COLOR", async () => {
    const { color } = await loadColors({
      tty: false,
      forceColor: "1",
      noColor: "1",
    });

    expect(color.green("texto")).toBe("\x1b[32mtexto\x1b[39m");
  });

  test("FORCE_COLOR=0 no fuerza color sin TTY", async () => {
    const { color } = await loadColors({ tty: false, forceColor: "0" });

    expect(color.red("texto")).toBe("texto");
  });

  test("FORCE_COLOR=false no fuerza color sin TTY", async () => {
    const { color } = await loadColors({ tty: false, forceColor: "false" });

    expect(color.red("texto")).toBe("texto");
  });
});
