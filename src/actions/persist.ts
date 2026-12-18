import type { Config } from "../types/Config.ts";
import { saveConfig } from "../storage/configStorage.ts";
import { showError } from "../presentation/output.ts";

export async function persist(config: Config): Promise<void> {
  try {
    await saveConfig(config);
  } catch {
    showError(
      "No se pudo guardar la configuración. Revisa los permisos del archivo.",
    );
  }
}
