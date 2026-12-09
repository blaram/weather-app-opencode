const CODES = {
  cyan: "\x1b[36m",
  yellow: "\x1b[33m",
  green: "\x1b[32m",
  red: "\x1b[31m",
} as const;

const RESET = "\x1b[39m";

export type ColorName = keyof typeof CODES;

function supportsColor(): boolean {
  const force = process.env.FORCE_COLOR;

  if (force !== undefined && force !== "0" && force.toLowerCase() !== "false") {
    return true;
  }

  if (process.env.NO_COLOR !== undefined) return false;
  if (process.env.TERM === "dumb") return false;

  return process.stdout.isTTY === true;
}

const enabled = supportsColor();

function paint(code: string, text: string): string {
  return enabled ? `${code}${text}${RESET}` : text;
}

export const color: Record<ColorName, (text: string) => string> = {
  cyan: (text) => paint(CODES.cyan, text),
  yellow: (text) => paint(CODES.yellow, text),
  green: (text) => paint(CODES.green, text),
  red: (text) => paint(CODES.red, text),
};
