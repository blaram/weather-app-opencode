import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import type { Config } from "../../src/types/Config.ts";
import { makeTempDir, removeTempDir } from "./temp.ts";

export interface TempConfigDir {
  root: string;
  file: string;
  readSaved(): Promise<Config | null>;
  writeRaw(content: string): Promise<void>;
  cleanup(): Promise<void>;
}

export async function createTempConfigDir(): Promise<TempConfigDir> {
  const root = await makeTempDir("weather-cli-config-");
  const previous = process.env.XDG_CONFIG_HOME;
  process.env.XDG_CONFIG_HOME = root;
  const file = join(root, "weather-cli", "config.json");

  return {
    root,
    file,
    async readSaved(): Promise<Config | null> {
      try {
        return JSON.parse(await readFile(file, "utf8")) as Config;
      } catch {
        return null;
      }
    },
    async writeRaw(content: string): Promise<void> {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, content);
    },
    async cleanup(): Promise<void> {
      if (previous === undefined) delete process.env.XDG_CONFIG_HOME;
      else process.env.XDG_CONFIG_HOME = previous;
      await removeTempDir(root);
    },
  };
}
