import type { Config } from "../types/Config.ts";
import type { MenuAction } from "../types/MenuOption.ts";
import { color } from "../utils/colors.ts";
import { MENU_WIDTH } from "../utils/constants.ts";
import { ask } from "./input.ts";
import { showError } from "./output.ts";

export function defineActions(actions: MenuAction[]): MenuAction[] {
  const seen = new Set<string>();

  for (const action of actions) {
    if (action.key.trim().length === 0) {
      throw new Error("Menu action key must not be empty.");
    }

    if (seen.has(action.key)) {
      throw new Error(`Duplicate menu action key: ${action.key}`);
    }

    seen.add(action.key);
  }

  return actions;
}

function labelOf(action: MenuAction, config: Config): string {
  return typeof action.label === "function" ? action.label(config) : action.label;
}

export function renderMenu(config: Config, actions: MenuAction[]): string {
  const line = color.cyan("═".repeat(MENU_WIDTH));
  const title = "WEATHER CLI";
  const leftPadding = Math.floor((MENU_WIDTH - title.length) / 2);
  const rightPadding = MENU_WIDTH - title.length - leftPadding;

  return [
    line,
    `${" ".repeat(leftPadding)}${color.cyan(title)}${" ".repeat(rightPadding)}`,
    line,
    ...actions.map((action) => `  ${color.cyan(labelOf(action, config))}`),
    line,
  ].join("\n");
}

export async function selectAction(
  actions: MenuAction[],
  config: Config,
  invalidMessage: string,
): Promise<MenuAction | null> {
  console.log(`\n${renderMenu(config, actions)}`);

  const option = await ask("  Selecciona una opción: ");
  const action = actions.find((candidate) => candidate.key === option);

  if (!action) {
    showError(invalidMessage);
    return null;
  }

  return action;
}

export function renderForecastMenu(config: Config): string {
  return [
    "\n  Pronóstico de 7 días",
    "  1. Ciudad default",
    `  2. Todas las ciudades (${config.cities.length})`,
    "  0. Volver",
  ].join("\n");
}
