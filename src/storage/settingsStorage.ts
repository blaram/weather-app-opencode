import type { Config, Unit } from "../types/Config.ts";

export function setUnit(config: Config, unit: Unit): Config {
  return { ...config, unit };
}
