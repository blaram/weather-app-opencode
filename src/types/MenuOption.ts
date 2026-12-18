import type { Config } from "./Config.ts";

export type MenuAction = {
  key: string;
  label: string | ((config: Config) => string);
  run: (config: Config) => Promise<Config | void>;
  exit?: true;
};
