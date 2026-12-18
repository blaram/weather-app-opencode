import { TIMEOUT_MS } from "../utils/constants.ts";
import { AppError } from "../utils/errors.ts";

export class WeatherError extends AppError {
  override name = "WeatherError";
}

export async function fetchJson(url: URL): Promise<unknown> {
  let response: Response;

  try {
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new WeatherError(
      "No se pudo conectar con el servicio del clima. Revisa tu conexión a internet.",
    );
  }

  if (!response.ok) {
    throw new WeatherError(
      `El servicio del clima respondió con un error (HTTP ${response.status}). Intenta de nuevo más tarde.`,
    );
  }

  try {
    return (await response.json()) as unknown;
  } catch {
    throw new WeatherError("El servicio del clima devolvió una respuesta inválida.");
  }
}
