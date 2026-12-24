import { mock } from "bun:test";

import { nodeReadlineMock } from "./readline.ts";

// Must be installed before any module that imports presentation/input.ts.
mock.module("node:readline", nodeReadlineMock);

export { readlineState, resetReadline } from "./readline.ts";

export const input = await import("../../src/presentation/input.ts");
