import { spyOn } from "bun:test";

const ANSI_PATTERN = /\x1b\[[0-9;]*[A-Za-z]/g;

export function stripAnsi(text: string): string {
  return text.replace(ANSI_PATTERN, "");
}

export interface ConsoleCapture {
  logs: string[];
  errors: string[];
  readonly output: string;
  readonly errorOutput: string;
  restore(): void;
}

export function captureConsole(): ConsoleCapture {
  const logs: string[] = [];
  const errors: string[] = [];

  const logSpy = spyOn(console, "log").mockImplementation(
    (...args: unknown[]) => {
      logs.push(stripAnsi(args.map((arg) => String(arg)).join(" ")));
    },
  );
  const errorSpy = spyOn(console, "error").mockImplementation(
    (...args: unknown[]) => {
      errors.push(stripAnsi(args.map((arg) => String(arg)).join(" ")));
    },
  );

  return {
    logs,
    errors,
    get output(): string {
      return logs.join("\n");
    },
    get errorOutput(): string {
      return errors.join("\n");
    },
    restore(): void {
      logSpy.mockRestore();
      errorSpy.mockRestore();
    },
  };
}

export interface StdoutCapture {
  writes: string[];
  readonly rawOutput: string;
  readonly output: string;
  restore(): void;
}

export function captureStdout(): StdoutCapture {
  const writes: string[] = [];

  const write = ((...args: Parameters<typeof process.stdout.write>) => {
    const chunk = args[0];
    writes.push(
      typeof chunk === "string" ? chunk : new TextDecoder().decode(chunk),
    );
    return true;
  }) as typeof process.stdout.write;

  const spy = spyOn(process.stdout, "write").mockImplementation(write);

  return {
    writes,
    get rawOutput(): string {
      return writes.join("");
    },
    get output(): string {
      return stripAnsi(writes.join(""));
    },
    restore(): void {
      spy.mockRestore();
    },
  };
}

export function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
